package com.mmg.labops;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ApiTest {
  static final String AGENT = "demo-agent-key";
  static final String RECEPTION = "demo-reception-key";
  static final String ANALYST = "demo-analyst-key";
  static final String MANAGER = "demo-manager-key";
  static final String WATER = """
      {"client":"Test Client","matrix":"WATER","tests":["WAT-PH"],"reason":"email request"}""";

  @Autowired MockMvc mvc;
  @Autowired ActionRepository actions;
  @Autowired SampleRepository samples;
  @Autowired AuditRepository audit;

  @BeforeEach
  void clean() {
    audit.deleteAll();
    actions.deleteAll();
    samples.deleteAll();
  }

  @Test
  void rejectsUnknownKeys() throws Exception {
    mvc.perform(get("/api/samples")).andExpect(status().isUnauthorized());
    mvc.perform(get("/api/samples").header("X-Api-Key", "nope")).andExpect(status().isUnauthorized());
  }

  @Test
  void registrationWaitsForReceptionAndThenCreatesTheSample() throws Exception {
    send(AGENT, "/api/samples", WATER).andExpect(status().isOk())
        .andExpect(jsonPath("$.status").value("PENDING")).andExpect(jsonPath("$.sampleCode").value(nullValue()));
    assertThat(samples.count()).isZero();

    send(RECEPTION, "/api/actions/" + lastAction() + "/approve", "{}").andExpect(status().isOk())
        .andExpect(jsonPath("$.status").value("EXECUTED")).andExpect(jsonPath("$.decidedBy").value("rita.reception"));
    assertThat(samples.findAll()).singleElement().satisfies(s -> {
      assertThat(s.getStatus()).isEqualTo(SampleStatus.RECEIVED);
      assertThat(s.getClient()).isEqualTo("Test Client");
    });
    mvc.perform(get("/api/audit").header("X-Api-Key", MANAGER)).andExpect(jsonPath("$", hasSize(2)));
  }

  @Test
  void startingAnalysisIsAutomatic() throws Exception {
    String code = sampleIn(SampleStatus.RECEIVED);
    change(AGENT, code, "IN_ANALYSIS").andExpect(jsonPath("$.status").value("EXECUTED"));
    assertThat(statusOf(code)).isEqualTo(SampleStatus.IN_ANALYSIS);
  }

  @ParameterizedTest
  @CsvSource({AGENT, RECEPTION, ANALYST})
  void onlyTheManagerCanReleaseResults(String key) throws Exception {
    String code = sampleIn(SampleStatus.RESULTS_READY);
    change(AGENT, code, "RELEASED").andExpect(jsonPath("$.status").value("PENDING"));
    send(key, "/api/actions/" + lastAction() + "/approve", "{}").andExpect(status().isForbidden());
    assertThat(statusOf(code)).isEqualTo(SampleStatus.RESULTS_READY);

    send(MANAGER, "/api/actions/" + lastAction() + "/approve", "{}").andExpect(status().isOk());
    assertThat(statusOf(code)).isEqualTo(SampleStatus.RELEASED);
  }

  @Test
  void nobodyApprovesTheirOwnRequest() throws Exception {
    String code = sampleIn(SampleStatus.RESULTS_READY);
    change(MANAGER, code, "RELEASED").andExpect(jsonPath("$.status").value("PENDING"));
    send(MANAGER, "/api/actions/" + lastAction() + "/approve", "{}").andExpect(status().isForbidden());
  }

  @Test
  void anActionIsDecidedOnce() throws Exception {
    send(AGENT, "/api/samples", WATER);
    send(RECEPTION, "/api/actions/" + lastAction() + "/approve", "{}").andExpect(status().isOk());
    send(MANAGER, "/api/actions/" + lastAction() + "/reject", "{\"note\":\"late\"}").andExpect(status().isConflict());
    assertThat(samples.count()).isEqualTo(1);
  }

  @Test
  void rejectingLeavesTheSampleUntouched() throws Exception {
    String code = sampleIn(SampleStatus.RESULTS_READY);
    change(AGENT, code, "RELEASED");
    send(MANAGER, "/api/actions/" + lastAction() + "/reject", "{\"note\":\"repeat the test\"}")
        .andExpect(jsonPath("$.status").value("REJECTED")).andExpect(jsonPath("$.decisionNote").value("repeat the test"));
    assertThat(statusOf(code)).isEqualTo(SampleStatus.RESULTS_READY);
  }

  @Test
  void approvalIsCheckedAgainstTheCurrentState() throws Exception {
    String code = sampleIn(SampleStatus.RESULTS_READY);
    change(AGENT, code, "RELEASED");
    long release = lastAction();
    change(AGENT, code, "IN_ANALYSIS"); // sent back to the bench meanwhile
    send(MANAGER, "/api/actions/" + release + "/approve", "{}").andExpect(status().isUnprocessableContent());
    assertThat(actions.findById(release).orElseThrow().getStatus()).isEqualTo(ActionStatus.PENDING);
  }

  @Test
  void retryingWithTheSameKeyDoesNotDuplicate() throws Exception {
    for (int i = 0; i < 2; i++)
      mvc.perform(post("/api/samples").header("X-Api-Key", AGENT).header("Idempotency-Key", "run-1:call-1")
          .contentType(MediaType.APPLICATION_JSON).content(WATER)).andExpect(status().isOk());
    assertThat(actions.count()).isEqualTo(1);
  }

  @ParameterizedTest
  @CsvSource(delimiter = '|', value = {
      "WATER | SOIL-NPK | Test 'SOIL-NPK' does not exist for matrix WATER",
      "BLOOD | WAT-PH   | Unknown matrix 'BLOOD'. Valid: WATER, SOIL, FOOD"})
  void explainsBrokenRules(String matrix, String test, String detail) throws Exception {
    send(AGENT, "/api/samples", """
        {"client":"X","matrix":"%s","tests":["%s"],"reason":"r"}""".formatted(matrix, test))
        .andExpect(status().isUnprocessableContent()).andExpect(jsonPath("$.detail").value(detail));
  }

  @Test
  void refusesImpossibleTransitionsAndMissingSamples() throws Exception {
    change(AGENT, sampleIn(SampleStatus.RECEIVED), "RELEASED").andExpect(status().isUnprocessableContent());
    change(AGENT, "S-99999", "IN_ANALYSIS").andExpect(status().isNotFound());
    change(AGENT, "not-a-code", "IN_ANALYSIS").andExpect(status().isUnprocessableContent());
    send(AGENT, "/api/samples", "{}").andExpect(status().isBadRequest());
  }

  private ResultActions send(String key, String url, String body) throws Exception {
    return mvc.perform(post(url).header("X-Api-Key", key).contentType(MediaType.APPLICATION_JSON).content(body));
  }

  private ResultActions change(String key, String code, String target) throws Exception {
    return send(key, "/api/samples/" + code + "/status", "{\"target\":\"%s\",\"reason\":\"test\"}".formatted(target));
  }

  private long lastAction() { return actions.findTop100ByOrderByIdDesc().getFirst().getId(); }

  private SampleStatus statusOf(String code) { return samples.findById(Sample.idOf(code)).orElseThrow().getStatus(); }

  private String sampleIn(SampleStatus status) {
    Sample s = new Sample("Client", "WATER", List.of("WAT-PH"));
    if (status != SampleStatus.RECEIVED) s.moveTo(SampleStatus.IN_ANALYSIS);
    if (status == SampleStatus.RESULTS_READY) s.moveTo(SampleStatus.RESULTS_READY);
    return samples.save(s).getCode();
  }
}
