package org.uorderflow.controller;

import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.uorderflow.dto.order.OrderDetailsResponseDTO;
import org.uorderflow.dto.order.OrderSummaryResponseDTO;
import org.uorderflow.dto.order.OrderUpdateDTO;
import org.uorderflow.service.order.OrderService;

import java.time.LocalDate;

@RestController
@RequestMapping("/api/orders")
public class OrderController {

    private final OrderService orderService;

    public OrderController(OrderService orderService) {
        this.orderService = orderService;
    }

    @GetMapping
    public ResponseEntity<Page<OrderSummaryResponseDTO>> findAll(
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate date,

            @PageableDefault(
                    page = 0,
                    size = 30,
                    sort = "createdAt",
                    direction = Sort.Direction.DESC
            ) Pageable pageable
    ) {
        return ResponseEntity.ok(orderService.findAll(date, pageable));
    }

    @GetMapping("/{id}")
    public ResponseEntity<OrderDetailsResponseDTO> findById(@PathVariable Long id){
        return ResponseEntity.ok(orderService.findById(id));
    }

    @PutMapping("/{id}")
    public ResponseEntity<OrderDetailsResponseDTO> update(@PathVariable Long id, @RequestBody @Valid OrderUpdateDTO data){
        return ResponseEntity.ok(orderService.update(id, data));
    }

    @PatchMapping("/{id}/cancel")
    public ResponseEntity<OrderDetailsResponseDTO> cancelOrder(@PathVariable Long id){
        return ResponseEntity.ok(orderService.cancelOrder(id));
    }

    @PatchMapping("/{id}/prepare")
    public ResponseEntity<OrderDetailsResponseDTO> prepareOrder(@PathVariable Long id){
        return ResponseEntity.ok(orderService.prepareOrder(id));
    }

    @PatchMapping("/{id}/ready")
    public ResponseEntity<OrderDetailsResponseDTO> markAsReady(@PathVariable Long id){
        return ResponseEntity.ok(orderService.markAsReady(id));
    }

    @PatchMapping("/{id}/deliver")
    public ResponseEntity<OrderDetailsResponseDTO> deliverOrder(@PathVariable Long id){
        return ResponseEntity.ok(orderService.deliverOrder(id));
    }
}
