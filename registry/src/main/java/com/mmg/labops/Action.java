package com.mmg.labops;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import java.time.Instant;
import java.util.List;
import java.util.Set;

/** Something somebody (usually the agent) wants to do. It may need a person's approval first. */
@Entity
public class Action {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;
  private String idempotencyKey;
  @Enumerated(EnumType.STRING)
  private ActionType type;
  private Long sampleId;
  private String client;
  private String matrix;
  private String tests;
  @Enumerated(EnumType.STRING)
  private SampleStatus targetStatus;
  private String reason;
  @Enumerated(EnumType.STRING)
  private ActionStatus status = ActionStatus.PENDING;
  private String requestedBy;
  private String decidedBy;
  private String decisionNote;
  private Instant createdAt = Instant.now();
  private Instant decidedAt;

  protected Action() {}

  static Action register(String client, String matrix, List<String> tests, String reason, String by, String key) {
    Action a = new Action();
    a.type = ActionType.REGISTER_SAMPLE;
    a.client = client;
    a.matrix = matrix;
    a.tests = String.join(",", tests);
    return a.requested(reason, by, key);
  }

  static Action changeStatus(long sampleId, SampleStatus target, String reason, String by, String key) {
    Action a = new Action();
    a.type = ActionType.CHANGE_STATUS;
    a.sampleId = sampleId;
    a.targetStatus = target;
    return a.requested(reason, by, key);
  }

  private Action requested(String reason, String by, String key) {
    this.reason = reason;
    this.requestedBy = by;
    this.idempotencyKey = key;
    return this;
  }

  void executed(long sampleId, String by) {
    this.sampleId = sampleId;
    decide(ActionStatus.EXECUTED, by, null);
  }

  void rejected(String by, String note) { decide(ActionStatus.REJECTED, by, note); }

  private void decide(ActionStatus status, String by, String note) {
    this.status = status;
    this.decidedBy = by;
    this.decisionNote = note;
    this.decidedAt = Instant.now();
  }

  public Long getId() { return id; }
  public ActionType getType() { return type; }
  public String getSampleCode() { return sampleId == null ? null : Sample.codeOf(sampleId); }
  public String getClient() { return client; }
  public String getMatrix() { return matrix; }
  public List<String> getTests() { return tests == null ? List.of() : List.of(tests.split(",")); }
  public SampleStatus getTargetStatus() { return targetStatus; }
  public String getReason() { return reason; }
  public ActionStatus getStatus() { return status; }
  public Set<Role> getApprovers() { return ActionPolicy.approversFor(type, targetStatus); }
  public String getRequestedBy() { return requestedBy; }
  public String getDecidedBy() { return decidedBy; }
  public String getDecisionNote() { return decisionNote; }
  public Instant getCreatedAt() { return createdAt; }
  public Instant getDecidedAt() { return decidedAt; }
}
