package com.mmg.labops;

/** The caller is known but its role may not do this (HTTP 403). */
public class ForbiddenAction extends RuntimeException {
  public ForbiddenAction(String message) { super(message); }
}
