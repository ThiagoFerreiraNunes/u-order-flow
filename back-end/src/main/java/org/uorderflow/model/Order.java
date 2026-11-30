package org.uorderflow.model;

import jakarta.persistence.*;
import lombok.*;
import org.uorderflow.enums.order.OrderStatus;

import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;

@Table(name = "tb_orders")
@Entity(name = "Order")
@Getter
@Setter
@AllArgsConstructor
@NoArgsConstructor
@EqualsAndHashCode(of = "id")
public class Order {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "order_id")
    private Long id;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, name = "order_status")
    private OrderStatus status;

    @Column(nullable = false, name = "created_at")
    private LocalDateTime createdAt;

    @Column(name = "delivered_at")
    private LocalDateTime deliveredAt;

    @OneToMany(mappedBy = "order", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<OrderProduct> items = new ArrayList<>();

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(nullable = false, name = "user_id")
    private User employee;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(nullable = false, name = "bill_id")
    private Bill bill;

    public Order(User employee){
        this.employee = employee;
        this.status = OrderStatus.WAITING;
        this.createdAt = LocalDateTime.now(ZoneOffset.UTC);
        this.deliveredAt = null;
    }

    public void addItem(OrderProduct item){
        this.items.add(item);
        item.setOrder(this);
    }

    public void update(User employee){
        if(employee != null) this.employee = employee;
    }

    public void cancelOrder(){
        this.status = OrderStatus.CANCELLED;
    }

    public void prepareOrder(){
        this.status = OrderStatus.PREPARING;
    }

    public void markAsReady(){
        this.status = OrderStatus.READY;
    }

    public void deliverOrder(){
        this.status = OrderStatus.DELIVERED;
        this.deliveredAt = LocalDateTime.now(ZoneOffset.UTC);
    }
}
