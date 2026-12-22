package com.mmg.labops;

import io.micrometer.core.instrument.MeterRegistry;
import java.util.List;
import java.util.NoSuchElementException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ActionService {
  private final ActionRepository actions;
  private final SampleRepository samples;
  private final AuditRepository audit;
  private final MeterRegistry metrics;

  public ActionService(ActionRepository actions, SampleRepository samples, AuditRepository audit, MeterRegistry metrics) {
    this.actions = actions;
    this.samples = samples;
    this.audit = audit;
    this.metrics = metrics;
  }

  @Transactional
  public Action requestRegistration(Actor actor, String client, String matrix, List<String> tests, String reason, String key) {
    var existing = findExisting(key);
    if (existing != null) return existing;
    TestCatalog.check(matrix, tests);
    return submit(actor, Action.register(client.strip(), matrix, tests.stream().distinct().toList(), reason, actor.name(), key));
  }

  @Transactional
  public Action requestStatusChange(Actor actor, String sampleCode, SampleStatus target, String reason, String key) {
    var existing = findExisting(key);
    if (existing != null) return existing;
    Sample sample = samples.lockById(Sample.idOf(sampleCode)).orElseThrow(() -> new NoSuchElementException("Sample " + sampleCode + " not found"));
    if (!sample.getStatus().canMoveTo(target))
      throw new RuleViolation(sampleCode + " cannot go from " + sample.getStatus() + " to " + target);
    return submit(actor, Action.changeStatus(sample.getId(), target, reason, actor.name(), key));
  }

  @Transactional
  public Action approve(Actor actor, long id) {
    Action action = lockForDecision(actor, id);
    execute(action, actor);
    log(actor, "APPROVED", action);
    return action;
  }

  @Transactional
  public Action reject(Actor actor, long id, String note) {
    Action action = lockForDecision(actor, id);
    action.rejected(actor.name(), note);
    log(actor, "REJECTED", action);
    return action;
  }

  private Action findExisting(String key) {
    return key == null ? null : actions.findByIdempotencyKey(key).orElse(null);
  }

  private Action submit(Actor actor, Action action) {
    boolean automatic = action.getApprovers().isEmpty();
    actions.save(action);
    if (automatic) execute(action, actor);
    log(actor, automatic ? "EXECUTED" : "REQUESTED", action);
    return action;
  }

  private Action lockForDecision(Actor actor, long id) {
    Action action = actions.lockById(id).orElseThrow(() -> new NoSuchElementException("Action " + id + " not found"));
    if (!action.getApprovers().contains(actor.role()))
      throw new ForbiddenAction("This action must be decided by one of " + action.getApprovers());
    if (action.getRequestedBy().equals(actor.name()))
      throw new ForbiddenAction("You cannot decide on your own request");
    if (action.getStatus() != ActionStatus.PENDING)
      throw new IllegalStateException("Action " + id + " was already " + action.getStatus() + " by " + action.getDecidedBy());
    return action;
  }

  /** Rules are checked again here: the sample may have changed since the action was requested. */
  private void execute(Action action, Actor actor) {
    Sample sample = switch (action.getType()) {
      case REGISTER_SAMPLE -> samples.save(new Sample(action.getClient(), action.getMatrix(), action.getTests()));
      case CHANGE_STATUS -> {
        Sample s = samples.lockById(Sample.idOf(action.getSampleCode())).orElseThrow();
        s.moveTo(action.getTargetStatus());
        yield s;
      }
    };
    action.executed(sample.getId(), actor.name());
  }

  private void log(Actor actor, String event, Action a) {
    String what = a.getType() == ActionType.REGISTER_SAMPLE
        ? "Register " + a.getMatrix() + " sample for " + a.getClient() + " " + a.getTests()
        : a.getSampleCode() + " to " + a.getTargetStatus();
    Long sampleId = a.getSampleCode() == null ? null : Sample.idOf(a.getSampleCode());
    audit.save(new AuditEvent(actor, event, a.getId(), sampleId, what));
    metrics.counter("labops.actions", "type", a.getType().name(), "event", event).increment();
  }
}
