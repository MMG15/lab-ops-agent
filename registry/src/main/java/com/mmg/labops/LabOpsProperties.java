package com.mmg.labops;

import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties("labops")
public record LabOpsProperties(boolean demoData, List<User> users) {
  public record User(String name, Role role, String key) {}
}
