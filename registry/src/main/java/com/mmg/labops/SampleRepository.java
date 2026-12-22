package com.mmg.labops;

import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

public interface SampleRepository extends JpaRepository<Sample, Long> {
  List<Sample> findTop100ByOrderByIdDesc();
  List<Sample> findTop100ByStatusOrderByIdDesc(SampleStatus status);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select s from Sample s where s.id = :id")
  Optional<Sample> lockById(long id);
}
