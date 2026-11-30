package org.uorderflow.service.restaurantTable;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.uorderflow.dto.restaurantTable.RestaurantTableCreateDTO;
import org.uorderflow.dto.restaurantTable.RestaurantTableUpdateDTO;
import org.uorderflow.infra.exception.BusinessRuleException;
import org.uorderflow.model.*;
import org.uorderflow.repository.*;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class RestaurantTableServiceTest {
    @Mock RestaurantTableRepository tableRepository;
    @Mock RestaurantTableValidation tableValidation;

    @Test void tableDeletionIsBlockedByOpenBillsAndSoftDeletesWhenClear() {
        RestaurantTable table = new RestaurantTable(new RestaurantTableCreateDTO(2));
        when(tableValidation.validateRestaurantTable(5L)).thenReturn(table);
        doThrow(new BusinessRuleException("Cannot delete a restaurant table while there is an open bill linked to it."))
                .doNothing()
                .when(tableValidation).validateTableDeletion(5L);
        var service = new RestaurantTableService(tableRepository, tableValidation);

        assertThatThrownBy(() -> service.delete(5L))
                .isInstanceOf(BusinessRuleException.class)
                .hasMessage("Cannot delete a restaurant table while there is an open bill linked to it.");
        service.delete(5L);
        assertThat(table.getIsDeleted()).isTrue();
        verify(tableValidation, times(2)).validateTableDeletion(5L);
    }

    @Test void tableCreateRejectsDuplicateNumber() {
        when(tableRepository.existsByNumber(8)).thenReturn(true);
        var service = new RestaurantTableService(tableRepository, tableValidation);
        assertThatThrownBy(() -> service.create(new RestaurantTableCreateDTO(8)))
                .isInstanceOf(BusinessRuleException.class);
        verify(tableRepository, never()).save(any(RestaurantTable.class));
    }

    @Test void tableUpdateChangesNumberAfterValidation() {
        RestaurantTable table = new RestaurantTable(3L, 2, false);
        when(tableValidation.validateRestaurantTable(3L)).thenReturn(table);
        when(tableRepository.existsByNumberAndIdNot(8, 3L)).thenReturn(false);
        var service = new RestaurantTableService(tableRepository, tableValidation);
        assertThat(service.update(3L, new RestaurantTableUpdateDTO(8)).number()).isEqualTo(8);
    }

    @Test void tableCreationAndLookupReturnResponses() {
        RestaurantTable table = new RestaurantTable(3L, 2, false);
        when(tableRepository.existsByNumber(9)).thenReturn(false);
        when(tableRepository.findAllSorted()).thenReturn(java.util.List.of(table));
        when(tableValidation.validateRestaurantTable(3L)).thenReturn(table);
        var service = new RestaurantTableService(tableRepository, tableValidation);

        assertThat(service.create(new RestaurantTableCreateDTO(9)).number()).isEqualTo(9);
        assertThat(service.findAll()).extracting(response -> response.number()).containsExactly(2);
        assertThat(service.findById(3L).number()).isEqualTo(2);
    }
}
