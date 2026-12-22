package com.mmg.labops;

import java.util.NoSuchElementException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

/** Every error carries a readable detail: people see it in the panel and the agent reads it to correct itself. */
@RestControllerAdvice
public class ErrorHandler extends ResponseEntityExceptionHandler {
  @ExceptionHandler
  ProblemDetail rule(RuleViolation e) { return problem(HttpStatus.UNPROCESSABLE_CONTENT, e); }

  @ExceptionHandler
  ProblemDetail forbidden(ForbiddenAction e) { return problem(HttpStatus.FORBIDDEN, e); }

  @ExceptionHandler
  ProblemDetail missing(NoSuchElementException e) { return problem(HttpStatus.NOT_FOUND, e); }

  @ExceptionHandler
  ProblemDetail conflict(IllegalStateException e) { return problem(HttpStatus.CONFLICT, e); }

  private static ProblemDetail problem(HttpStatus status, Exception e) {
    return ProblemDetail.forStatusAndDetail(status, e.getMessage());
  }
}
