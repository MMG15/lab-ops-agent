package com.mmg.labops;

import java.util.Collection;
import java.util.List;

/** Fictional catalog. A real lab would keep it in its own table. */
public final class TestCatalog {
  private TestCatalog() {}

  public record LabTest(String code, String name, String matrix) {}

  public static final List<LabTest> ALL = List.of(
      new LabTest("WAT-PH", "pH in water", "WATER"),
      new LabTest("WAT-COLI", "Total coliforms", "WATER"),
      new LabTest("WAT-NO3", "Nitrates", "WATER"),
      new LabTest("SOIL-PH", "pH in soil", "SOIL"),
      new LabTest("SOIL-NPK", "Nitrogen, phosphorus and potassium", "SOIL"),
      new LabTest("FOOD-SALM", "Salmonella detection", "FOOD"),
      new LabTest("FOOD-MOIST", "Moisture content", "FOOD"));

  public static void check(String matrix, Collection<String> codes) {
    if (ALL.stream().noneMatch(t -> t.matrix().equals(matrix)))
      throw new RuleViolation("Unknown matrix '" + matrix + "'. Valid: WATER, SOIL, FOOD");
    for (String code : codes)
      if (ALL.stream().noneMatch(t -> t.code().equals(code) && t.matrix().equals(matrix)))
        throw new RuleViolation("Test '" + code + "' does not exist for matrix " + matrix);
  }
}
