package com.mmg.labops;

import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

public interface ActionRepository extends JpaRepository<Action, Long> {
  Optional<Action> findByIdempotencyKey(String key);
  List<Action> findTop100ByOrderByIdDesc();
  List<Action> findTop100ByStatusOrderByIdDesc(ActionStatus status);

  /** Row lock, so two people clicking "approve" at once cannot run the action twice. */
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select a from Action a where a.id = :id")
  Optional<Action> lockById(long id);
}
