package org.uorderflow.repository;

import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.test.context.ActiveProfiles;
import org.uorderflow.dto.bill.BillCreateDTO;
import org.uorderflow.dto.orderProduct.OrderProductCreateDTO;
import org.uorderflow.dto.product.ProductCreateDTO;
import org.uorderflow.dto.productCategory.ProductCategoryCreateDTO;
import org.uorderflow.dto.user.UserRegisterDTO;
import org.uorderflow.enums.order.OrderStatus;
import org.uorderflow.enums.user.UserRole;
import org.uorderflow.model.*;

import java.math.BigDecimal;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

@DataJpaTest
@ActiveProfiles("test")
class OrderProductRepositoryTest {
    @Autowired EntityManager entityManager;
    @Autowired OrderProductRepository repository;

    @Test void detectsProductsReferencedByActiveOrders() {
        Product product = new Product(new ProductCreateDTO("Soup", "Hot", "soup.png", BigDecimal.TEN, 1L, true),
                persist(new ProductCategory(new ProductCategoryCreateDTO("Food"))));
        entityManager.persist(product);
        OrderProduct item = new OrderProduct(new OrderProductCreateDTO(product.getId(), null, 1), product);
        Order order = createOrder(OrderStatus.PREPARING);
        order.addItem(item);
        entityManager.persist(order);
        entityManager.flush();

        assertThat(repository.existsByProductIdAndOrderStatusIn(product.getId(), List.of(OrderStatus.WAITING, OrderStatus.PREPARING))).isTrue();
        assertThat(repository.existsByProductIdAndOrderStatusIn(999L, List.of(OrderStatus.WAITING, OrderStatus.PREPARING))).isFalse();
    }

    private <T> T persist(T entity) { entityManager.persist(entity); return entity; }

    private Order createOrder(OrderStatus status) {
        User employee = persist(new User(new UserRegisterDTO("Cook", "cook@test.com", "secret1", UserRole.COOK), "encoded"));
        Bill bill = persist(new Bill(new BillCreateDTO("Guest", null), null));
        Order order = new Order(employee);
        order.setStatus(status);
        bill.addOrder(order);
        return order;
    }
}
