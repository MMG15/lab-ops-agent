package com.mmg.labops;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.NoSuchElementException;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
public class ApiController {
  private final ActionService service;
  private final ActionRepository actions;
  private final SampleRepository samples;
  private final AuditRepository audit;

  public ApiController(ActionService service, ActionRepository actions, SampleRepository samples, AuditRepository audit) {
    this.service = service;
    this.actions = actions;
    this.samples = samples;
    this.audit = audit;
  }

  public record RegistrationRequest(
      @NotBlank @Size(max = 120) String client,
      @NotBlank String matrix,
      @NotEmpty @Size(max = 10) List<@NotBlank String> tests,
      @NotBlank @Size(max = 500) String reason) {}

  public record StatusChangeRequest(@NotNull SampleStatus target, @NotBlank @Size(max = 500) String reason) {}

  public record Rejection(@NotBlank @Size(max = 500) String note) {}

  @GetMapping("/me")
  public Actor me(@RequestAttribute Actor actor) { return actor; }

  @GetMapping("/tests")
  public List<TestCatalog.LabTest> tests() { return TestCatalog.ALL; }

  @GetMapping("/policy")
  public List<ActionPolicy.Rule> policy() { return ActionPolicy.describe(); }

  @GetMapping("/samples")
  public List<Sample> samples(@RequestParam(required = false) SampleStatus status) {
    return status == null ? samples.findTop100ByOrderByIdDesc() : samples.findTop100ByStatusOrderByIdDesc(status);
  }

  @GetMapping("/samples/{code}")
  public Sample sample(@PathVariable String code) {
    return samples.findById(Sample.idOf(code)).orElseThrow(() -> new NoSuchElementException("Sample " + code + " not found"));
  }

  @PostMapping("/samples")
  public Action register(@RequestAttribute Actor actor, @Valid @RequestBody RegistrationRequest r,
      @RequestHeader(name = "Idempotency-Key", required = false) String key) {
    return service.requestRegistration(actor, r.client(), r.matrix(), r.tests(), r.reason(), key);
  }

  @PostMapping("/samples/{code}/status")
  public Action changeStatus(@RequestAttribute Actor actor, @PathVariable String code,
      @Valid @RequestBody StatusChangeRequest r, @RequestHeader(name = "Idempotency-Key", required = false) String key) {
    return service.requestStatusChange(actor, code, r.target(), r.reason(), key);
  }

  @GetMapping("/actions")
  public List<Action> actions(@RequestParam(required = false) ActionStatus status) {
    return status == null ? actions.findTop100ByOrderByIdDesc() : actions.findTop100ByStatusOrderByIdDesc(status);
  }

  @PostMapping("/actions/{id}/approve")
  public Action approve(@RequestAttribute Actor actor, @PathVariable long id) { return service.approve(actor, id); }

  @PostMapping("/actions/{id}/reject")
  public Action reject(@RequestAttribute Actor actor, @PathVariable long id, @Valid @RequestBody Rejection r) {
    return service.reject(actor, id, r.note());
  }

  @GetMapping("/audit")
  public List<AuditEvent> audit() { return audit.findTop200ByOrderByIdDesc(); }
}
