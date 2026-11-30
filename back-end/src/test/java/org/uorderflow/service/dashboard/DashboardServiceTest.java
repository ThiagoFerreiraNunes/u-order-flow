package org.uorderflow.service.dashboard;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.uorderflow.infra.exception.BusinessRuleException;
import org.uorderflow.repository.BillRepository;
import org.uorderflow.repository.OrderRepository;
import org.uorderflow.repository.ProductRepository;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class DashboardServiceTest {

    @Mock private BillRepository billRepository;
    @Mock private OrderRepository orderRepository;
    @Mock private ProductRepository productRepository;
    @InjectMocks private DashboardService dashboardService;

    @Test
    void shouldBuildSummaryWithRevenueAverageTopProductsAndRecentAlerts() {
        LocalDate date = LocalDate.of(2026, 11, 29);
        LocalDateTime start = date.atStartOfDay();
        LocalDateTime end = date.plusDays(1).atStartOfDay();

        when(billRepository.sumPaidItemRevenueBetween(start, end)).thenReturn(new BigDecimal("100.00"));
        when(billRepository.countPaidBetween(start, end)).thenReturn(4L);
        when(orderRepository.countCreatedBetween(start, end)).thenReturn(9L);

        ProductRepository.TopProductAggregate product = mock(ProductRepository.TopProductAggregate.class);
        when(product.getProductId()).thenReturn(7L);
        when(product.getProductName()).thenReturn("Café");
        when(product.getQuantitySold()).thenReturn(3L);
        when(product.getTotalRevenue()).thenReturn(new BigDecimal("45.5"));
        when(productRepository.findTopProductsSoldBetween(eq(start), eq(end), any())).thenReturn(List.of(product));

        OrderRepository.DashboardAlertProjection alert = mock(OrderRepository.DashboardAlertProjection.class);
        LocalDateTime deliveredAt = date.atTime(12, 30);
        when(alert.getOrderId()).thenReturn(12L);
        when(alert.getTableNumber()).thenReturn(3);
        when(alert.getDeliveredAt()).thenReturn(deliveredAt);
        when(orderRepository.findRecentDeliveredAlerts(any())).thenReturn(List.of(alert));

        var result = dashboardService.getSummary(date);

        assertThat(result.date()).isEqualTo(date);
        assertThat(result.totalOrders()).isEqualTo(9L);
        assertThat(result.totalRevenue()).isEqualByComparingTo("100.00");
        assertThat(result.averageTicket()).isEqualByComparingTo("25.00");
        assertThat(result.topProducts()).singleElement().satisfies(top -> {
            assertThat(top.productId()).isEqualTo(7L);
            assertThat(top.productName()).isEqualTo("Café");
            assertThat(top.quantitySold()).isEqualTo(3L);
            assertThat(top.totalRevenue()).isEqualByComparingTo("45.50");
        });
        assertThat(result.recentAlerts()).singleElement().satisfies(item -> {
            assertThat(item.orderId()).isEqualTo(12L);
            assertThat(item.tableName()).isEqualTo("Mesa 03");
            assertThat(item.message()).isEqualTo("Pedido #0012 finalizado");
            assertThat(item.deliveredAt()).isEqualTo(deliveredAt);
        });
    }

    @Test
    void shouldUseZeroAmountsAndAverageWhenThereIsNoRevenueOrPaidBill() {
        LocalDate date = LocalDate.of(2026, 11, 29);
        when(billRepository.sumPaidItemRevenueBetween(any(), any())).thenReturn(null);
        when(billRepository.countPaidBetween(any(), any())).thenReturn(0L);
        when(orderRepository.countCreatedBetween(any(), any())).thenReturn(0L);
        when(productRepository.findTopProductsSoldBetween(any(), any(), any())).thenReturn(List.of());
        when(orderRepository.findRecentDeliveredAlerts(any())).thenReturn(List.of());

        var result = dashboardService.getSummary(date);

        assertThat(result.totalRevenue()).isEqualByComparingTo("0.00");
        assertThat(result.averageTicket()).isEqualByComparingTo("0.00");
        assertThat(result.topProducts()).isEmpty();
        assertThat(result.recentAlerts()).isEmpty();
    }

    @Test
    void shouldFillMissingDatesWithZeroOnRevenueChart() {
        LocalDate referenceDate = LocalDate.of(2026, 11, 29);
        LocalDate revenueDate = referenceDate.minusDays(2);
        BillRepository.DailyRevenueProjection revenue = mock(BillRepository.DailyRevenueProjection.class);
        when(revenue.getDate()).thenReturn(revenueDate);
        when(revenue.getRevenue()).thenReturn(new BigDecimal("10.555"));
        when(billRepository.findDailyPaidRevenueBetween(any(), any())).thenReturn(List.of(revenue));

        var result = dashboardService.getRevenueChart(referenceDate, 7);

        assertThat(result.startDate()).isEqualTo(referenceDate.minusDays(6));
        assertThat(result.endDate()).isEqualTo(referenceDate);
        assertThat(result.points()).hasSize(7);
        assertThat(result.points().get(0).dayOfWeek()).isEqualTo("SEG");
        assertThat(result.points().get(0).revenue()).isEqualByComparingTo("0.00");
        assertThat(result.points().get(4).revenue()).isEqualByComparingTo("10.56");
    }

    @Test
    void shouldRejectRevenueChartOutsideSupportedRange() {
        assertThatThrownBy(() -> dashboardService.getRevenueChart(LocalDate.now(), 6))
                .isInstanceOf(BusinessRuleException.class)
                .hasMessage("The number of chart days must be between 7 and 30.");

        verifyNoInteractions(billRepository);
    }
}
