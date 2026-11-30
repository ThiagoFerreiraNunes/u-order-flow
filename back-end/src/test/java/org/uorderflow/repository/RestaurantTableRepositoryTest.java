package org.uorderflow.repository;

import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.test.context.ActiveProfiles;
import org.uorderflow.dto.restaurantTable.RestaurantTableCreateDTO;
import org.uorderflow.model.RestaurantTable;

import static org.assertj.core.api.Assertions.assertThat;

@DataJpaTest
@ActiveProfiles("test")
class RestaurantTableRepositoryTest {
    @Autowired EntityManager entityManager;
    @Autowired RestaurantTableRepository repository;

    @Test void returnsTablesInNumberOrderAndHidesDeletedTables() {
        persist(12, false);
        persist(2, false);
        persist(6, true);
        entityManager.flush();
        assertThat(repository.findAllSorted()).extracting(RestaurantTable::getNumber).containsExactly(2, 12);
    }

    @Test void checksNumbersExcludingCurrentTable() {
        RestaurantTable table = persist(4, false);
        entityManager.flush();
        assertThat(repository.existsByNumber(4)).isTrue();
        assertThat(repository.existsByNumber(9)).isFalse();
        assertThat(repository.existsByNumberAndIdNot(4, table.getId())).isFalse();
        assertThat(repository.existsByNumberAndIdNot(4, 999L)).isTrue();
    }

    private RestaurantTable persist(int number, boolean deleted) {
        RestaurantTable table = new RestaurantTable(new RestaurantTableCreateDTO(number));
        if (deleted) table.delete();
        entityManager.persist(table);
        return table;
    }
}
