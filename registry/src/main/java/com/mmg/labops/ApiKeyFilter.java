package com.mmg.labops;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/** Turns the X-Api-Key header into an {@link Actor}. Everything under /api needs one. */
@Component
public class ApiKeyFilter extends OncePerRequestFilter {
  static final String ACTOR = "actor";
  private final LabOpsProperties properties;

  public ApiKeyFilter(LabOpsProperties properties) { this.properties = properties; }

  @Override
  protected boolean shouldNotFilter(HttpServletRequest request) {
    return request.getRequestURI().startsWith("/actuator/");
  }

  @Override
  protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
      throws ServletException, IOException {
    String key = request.getHeader("X-Api-Key");
    var user = key == null ? null : properties.users().stream().filter(u -> matches(u.key(), key)).findFirst().orElse(null);
    if (user == null) {
      response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
      response.setContentType("application/problem+json");
      response.getWriter().write("{\"status\":401,\"detail\":\"Missing or unknown X-Api-Key\"}");
      return;
    }
    request.setAttribute(ACTOR, new Actor(user.name(), user.role()));
    chain.doFilter(request, response);
  }

  private static boolean matches(String expected, String given) {
    return MessageDigest.isEqual(expected.getBytes(StandardCharsets.UTF_8), given.getBytes(StandardCharsets.UTF_8));
  }
}
