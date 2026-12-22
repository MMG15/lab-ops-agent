package com.mmg.labops;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import java.time.Instant;
import java.util.List;

@Entity
public class Sample {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;
  private String client;
  private String matrix;
  private String tests;
  @Enumerated(EnumType.STRING)
  private SampleStatus status;
  private Instant receivedAt;

  protected Sample() {}

  public Sample(String client, String matrix, List<String> tests) {
    this.client = client;
    this.matrix = matrix;
    this.tests = String.join(",", tests);
    this.status = SampleStatus.RECEIVED;
    this.receivedAt = Instant.now();
  }

  public static String codeOf(long id) { return "S-%05d".formatted(id); }

  public static long idOf(String code) {
    if (code == null || !code.matches("S-\\d{5,15}")) throw new RuleViolation("Invalid sample code '" + code + "'");
    return Long.parseLong(code.substring(2));
  }

  public void moveTo(SampleStatus next) {
    if (!status.canMoveTo(next)) throw new RuleViolation(getCode() + " cannot go from " + status + " to " + next);
    status = next;
  }

  public Long getId() { return id; }
  public String getCode() { return codeOf(id); }
  public String getClient() { return client; }
  public String getMatrix() { return matrix; }
  public List<String> getTests() { return List.of(tests.split(",")); }
  public SampleStatus getStatus() { return status; }
  public Instant getReceivedAt() { return receivedAt; }
}
