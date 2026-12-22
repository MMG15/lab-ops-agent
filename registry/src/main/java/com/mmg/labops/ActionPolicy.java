package com.mmg.labops;

import static com.mmg.labops.Role.ANALYST;
import static com.mmg.labops.Role.LAB_MANAGER;
import static com.mmg.labops.Role.RECEPTION;

import java.util.EnumSet;
import java.util.List;
import java.util.Set;

/**
 * Who has to approve what. This is the only place that decides it: the agent never sees a
 * switch to skip approval, so a prompt injection has nothing to flip.
 */
public final class ActionPolicy {
  private ActionPolicy() {}

  public record Rule(String action, Set<Role> approvers) {}

  /** An empty set means the action is low risk and runs immediately. */
  public static Set<Role> approversFor(ActionType type, SampleStatus target) {
    if (type == ActionType.REGISTER_SAMPLE) return EnumSet.of(RECEPTION, LAB_MANAGER);
    return switch (target) {
      case IN_ANALYSIS -> EnumSet.noneOf(Role.class);
      case RESULTS_READY -> EnumSet.of(ANALYST, LAB_MANAGER);
      case RELEASED, REJECTED -> EnumSet.of(LAB_MANAGER);
      case RECEIVED -> throw new RuleViolation("RECEIVED is only set when a sample is registered");
    };
  }

  public static List<Rule> describe() {
    return List.of(
        new Rule("Register a sample", approversFor(ActionType.REGISTER_SAMPLE, null)),
        new Rule("Start or repeat analysis", approversFor(ActionType.CHANGE_STATUS, SampleStatus.IN_ANALYSIS)),
        new Rule("Mark results ready", approversFor(ActionType.CHANGE_STATUS, SampleStatus.RESULTS_READY)),
        new Rule("Release results", approversFor(ActionType.CHANGE_STATUS, SampleStatus.RELEASED)),
        new Rule("Reject a sample", approversFor(ActionType.CHANGE_STATUS, SampleStatus.REJECTED)));
  }
}
