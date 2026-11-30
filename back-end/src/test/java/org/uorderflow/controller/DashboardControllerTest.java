package org.uorderflow.controller;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.uorderflow.dto.dashboard.DashboardRevenueChartResponseDTO;
import org.uorderflow.dto.dashboard.DashboardSummaryResponseDTO;
import org.uorderflow.service.dashboard.DashboardService;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class DashboardControllerTest {
    @Mock DashboardService dashboardService;

    @Test void getSummaryUsesRequestedDateOrTodayByDefault() {
        var controller = new DashboardController(dashboardService);
        var today = LocalDate.now();
        var requestedDate = LocalDate.of(2026, 1, 2);
        var summary = new DashboardSummaryResponseDTO(today, 0, BigDecimal.ZERO, BigDecimal.ZERO, List.of(), List.of());
        when(dashboardService.getSummary(nullable(LocalDate.class))).thenReturn(summary);
        assertThat(controller.getSummary(null).getBody()).isSameAs(summary);
        assertThat(controller.getSummary(requestedDate).getBody()).isSameAs(summary);
        verify(dashboardService).getSummary(today);
        verify(dashboardService).getSummary(requestedDate);
    }

    @Test void getRevenueChartUsesDefaultsAndForwardsRequestedRange() {
        var controller = new DashboardController(dashboardService);
        var chart = new DashboardRevenueChartResponseDTO(LocalDate.now(), LocalDate.now(), List.of());
        when(dashboardService.getRevenueChart(any(), anyInt())).thenReturn(chart);
        assertThat(controller.getRevenueChart(null, 14).getBody()).isSameAs(chart);
        assertThat(controller.getRevenueChart(LocalDate.of(2026, 1, 2), 30).getBody()).isSameAs(chart);
        verify(dashboardService).getRevenueChart(any(), eq(14));
        verify(dashboardService).getRevenueChart(LocalDate.of(2026, 1, 2), 30);
    }
}
