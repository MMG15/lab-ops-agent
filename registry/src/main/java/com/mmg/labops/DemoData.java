package com.mmg.labops;

import java.util.List;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** Fictional samples so the panel is not empty on first run. */
@Component
@ConditionalOnProperty("labops.demo-data")
public class DemoData implements CommandLineRunner {
  private final SampleRepository samples;

  public DemoData(SampleRepository samples) { this.samples = samples; }

  @Override
  @Transactional
  public void run(String... args) {
    if (samples.count() > 0) return;
    samples.save(new Sample("Blue River Waterworks", "WATER", List.of("WAT-PH", "WAT-COLI")));
    Sample ready = new Sample("Green Valley Farm", "SOIL", List.of("SOIL-NPK"));
    ready.moveTo(SampleStatus.IN_ANALYSIS);
    ready.moveTo(SampleStatus.RESULTS_READY);
    samples.save(ready);
    Sample running = new Sample("Sunny Bakery", "FOOD", List.of("FOOD-SALM", "FOOD-MOIST"));
    running.moveTo(SampleStatus.IN_ANALYSIS);
    samples.save(running);
  }
}
