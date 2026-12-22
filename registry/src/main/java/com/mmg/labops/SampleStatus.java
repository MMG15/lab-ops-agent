package com.mmg.labops;

public enum SampleStatus {
  RECEIVED, IN_ANALYSIS, RESULTS_READY, RELEASED, REJECTED;

  public boolean canMoveTo(SampleStatus next) {
    return switch (this) {
      case RECEIVED -> next == IN_ANALYSIS || next == REJECTED;
      case IN_ANALYSIS -> next == RESULTS_READY || next == REJECTED;
      // A result can go back to the bench if the reviewer is not satisfied.
      case RESULTS_READY -> next == RELEASED || next == IN_ANALYSIS || next == REJECTED;
      case RELEASED, REJECTED -> false;
    };
  }
}
