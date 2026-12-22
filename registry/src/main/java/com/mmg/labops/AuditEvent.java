package com.mmg.labops;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import java.time.Instant;

@Entity
public class AuditEvent {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;
  private Instant at = Instant.now();
  private String actor;
  @Enumerated(EnumType.STRING)
  private Role role;
  private String event;
  private Long actionId;
  private Long sampleId;
  private String detail;

  protected AuditEvent() {}

  public AuditEvent(Actor actor, String event, Long actionId, Long sampleId, String detail) {
    this.actor = actor.name();
    this.role = actor.role();
    this.event = event;
    this.actionId = actionId;
    this.sampleId = sampleId;
    this.detail = detail;
  }

  public Long getId() { return id; }
  public Instant getAt() { return at; }
  public String getActor() { return actor; }
  public Role getRole() { return role; }
  public String getEvent() { return event; }
  public Long getActionId() { return actionId; }
  public String getSampleCode() { return sampleId == null ? null : Sample.codeOf(sampleId); }
  public String getDetail() { return detail; }
}
