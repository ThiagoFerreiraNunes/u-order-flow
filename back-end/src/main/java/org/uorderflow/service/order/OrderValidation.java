package org.uorderflow.service.order;

import jakarta.persistence.EntityNotFoundException;
import org.springframework.stereotype.Component;
import org.uorderflow.enums.order.OrderAction;
import org.uorderflow.enums.order.OrderStatus;
import org.uorderflow.infra.exception.BusinessRuleException;
import org.uorderflow.model.Order;
import org.uorderflow.repository.OrderRepository;

@Component
public class OrderValidation {

    private final OrderRepository orderRepository;

    public OrderValidation(OrderRepository orderRepository) {
        this.orderRepository = orderRepository;
    }

    public Order validateOrder(Long id, OrderAction action){
        Order order = orderRepository
                .findByIdWithDetails(id)
                .orElseThrow(() -> new EntityNotFoundException("Order not found with id " + id + "."));

        if(action == null){
            return order;
        }

        switch (action){
            case UPDATE -> {
                if(order.getStatus() != OrderStatus.WAITING){
                    throw new BusinessRuleException("An order can only be edited if its status is WAITING.");
                }
            }
            case PREPARE -> {
                if(order.getStatus() != OrderStatus.WAITING){
                    throw new BusinessRuleException("An order can only be prepared if its status is WAITING.");
                }
            }
            case READY -> {
                if(order.getStatus() != OrderStatus.PREPARING){
                    throw new BusinessRuleException("An order can only be marked as ready if its status is PREPARING.");
                }
            }
            case DELIVER -> {
                if(order.getStatus() != OrderStatus.READY){
                    throw new BusinessRuleException("An order can only be delivered if its status is READY.");
                }
            }
            case CANCEL -> {
                if(order.getStatus() == OrderStatus.DELIVERED || order.getStatus() == OrderStatus.READY){
                    throw new BusinessRuleException("An order cannot be cancelled if its status is DELIVERED or READY.");
                }
            }
        }
        return order;
    }
}
