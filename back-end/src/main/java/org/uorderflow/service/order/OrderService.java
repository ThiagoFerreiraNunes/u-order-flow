package org.uorderflow.service.order;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.uorderflow.dto.order.OrderCreateDTO;
import org.uorderflow.dto.order.OrderDetailsResponseDTO;
import org.uorderflow.dto.order.OrderSummaryResponseDTO;
import org.uorderflow.dto.order.OrderUpdateDTO;
import org.uorderflow.dto.orderProduct.OrderProductCreateDTO;
import org.uorderflow.enums.bill.BillAction;
import org.uorderflow.enums.order.OrderAction;
import org.uorderflow.infra.exception.BusinessRuleException;
import org.uorderflow.model.*;
import org.uorderflow.repository.OrderRepository;
import org.uorderflow.service.bill.BillValidation;
import org.uorderflow.service.product.ProductValidation;
import org.uorderflow.service.user.UserValidation;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Service
public class OrderService {

    private final OrderRepository orderRepository;
    private final OrderValidation orderValidation;
    private final BillValidation billValidation;
    private final ProductValidation productValidation;
    private final UserValidation userValidation;

    public OrderService(OrderRepository orderRepository,
                        OrderValidation orderValidation,
                        BillValidation billValidation,
                        ProductValidation productValidation,
                        UserValidation userValidation) {
        this.orderRepository = orderRepository;
        this.orderValidation = orderValidation;
        this.billValidation = billValidation;
        this.productValidation = productValidation;
        this.userValidation = userValidation;
    }

    @Transactional
    public OrderDetailsResponseDTO createOrder(Long billId, OrderCreateDTO data){
        Bill bill = billValidation.validateBill(billId, BillAction.ADD_ORDER);
        User employee = userValidation.validateUser(data.employeeId());
        Order order = new Order(employee);

        for (OrderProductCreateDTO item : data.items()){
            Product product = productValidation.validateProduct(item.productId());

            if (Boolean.FALSE.equals(product.getIsAvailable())){
                throw new BusinessRuleException("The Product with the name " + product.getName() + " is not available.");
            }

            OrderProduct orderProduct = new OrderProduct(item, product);
            order.addItem(orderProduct);
        }

        bill.addOrder(order);
        orderRepository.save(order);
        return new OrderDetailsResponseDTO(order);
    }

    @Transactional(readOnly = true)
    public Page<OrderSummaryResponseDTO> findAll(LocalDate date, Pageable pageable) {
        if (date != null) {
            LocalDateTime startOfDay = date.atStartOfDay();
            LocalDateTime endExclusive = date.plusDays(1).atStartOfDay();

            return orderRepository.findAllPagedByDate(
                    startOfDay,
                    endExclusive,
                    pageable
            ).map(OrderSummaryResponseDTO::new);
        }

        return orderRepository.findAllPaged(pageable)
                .map(OrderSummaryResponseDTO::new);
    }

    @Transactional(readOnly = true)
    public OrderDetailsResponseDTO findById(Long id){
        Order order = orderValidation.validateOrder(id, null);
        return new OrderDetailsResponseDTO(order);
    }

    @Transactional
    public OrderDetailsResponseDTO update(Long id, OrderUpdateDTO data){
        Order order = orderValidation.validateOrder(id, OrderAction.UPDATE);
        User employee = userValidation.validateUser(data.employeeId());
        order.update(employee);

        if (data.items() != null){
            order.getItems().clear();

            for (OrderProductCreateDTO item : data.items()) {
                Product product = productValidation.validateProduct(item.productId());

                if (Boolean.FALSE.equals(product.getIsAvailable())){
                    throw new BusinessRuleException("The Product with the name " + product.getName() + " is not available.");
                }

                OrderProduct orderProduct = new OrderProduct(item, product);
                order.addItem(orderProduct);
            }
        }

        return new OrderDetailsResponseDTO(order);
    }

    @Transactional
    public OrderDetailsResponseDTO prepareOrder(Long id){
        Order order = orderValidation.validateOrder(id, OrderAction.PREPARE);
        order.prepareOrder();
        return new OrderDetailsResponseDTO(order);
    }

    @Transactional
    public OrderDetailsResponseDTO markAsReady(Long id){
        Order order = orderValidation.validateOrder(id, OrderAction.READY);
        order.markAsReady();
        return new OrderDetailsResponseDTO(order);
    }

    @Transactional
    public OrderDetailsResponseDTO deliverOrder(Long id){
        Order order = orderValidation.validateOrder(id, OrderAction.DELIVER);
        order.deliverOrder();
        return new OrderDetailsResponseDTO(order);
    }

    @Transactional
    public OrderDetailsResponseDTO cancelOrder(Long id){
        Order order = orderValidation.validateOrder(id, OrderAction.CANCEL);
        order.cancelOrder();
        return new OrderDetailsResponseDTO(order);
    }
}
