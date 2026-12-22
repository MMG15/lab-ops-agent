package com.mmg.labops;

/** The request is well formed but breaks a business rule (HTTP 422). */
public class RuleViolation extends RuntimeException {
  public RuleViolation(String message) { super(message); }
}
