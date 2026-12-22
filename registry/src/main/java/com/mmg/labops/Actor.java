package com.mmg.labops;

/** The authenticated caller, resolved from its API key by {@link ApiKeyFilter}. */
public record Actor(String name, Role role) {}
