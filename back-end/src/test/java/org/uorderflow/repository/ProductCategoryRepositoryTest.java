package org.uorderflow.repository;

import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.test.context.ActiveProfiles;
import org.uorderflow.dto.productCategory.ProductCategoryCreateDTO;
import org.uorderflow.model.ProductCategory;

import static org.assertj.core.api.Assertions.assertThat;

@DataJpaTest
@ActiveProfiles("test")
class ProductCategoryRepositoryTest {
    @Autowired EntityManager entityManager;
    @Autowired ProductCategoryRepository repository;

    @Test void returnsCategoriesAlphabeticallyAndExcludesSoftDeletedRows() {
        persist("Zeta", false);
        persist("Alpha", false);
        persist("Hidden", true);
        entityManager.flush();

        assertThat(repository.findAllSorted()).extracting(ProductCategory::getName)
                .containsExactly("Alpha", "Zeta");
    }

    @Test void checksNameAndCategoryUsage() {
        ProductCategory category = persist("Drinks", false);
        entityManager.flush();
        assertThat(repository.existsByName("Drinks")).isTrue();
        assertThat(repository.existsByName("Food")).isFalse();
        assertThat(repository.existsByNameAndIdNot("Drinks", category.getId())).isFalse();
        assertThat(repository.existsByNameAndIdNot("DRINKS", 999L)).isTrue();
    }

    private ProductCategory persist(String name, boolean deleted) {
        ProductCategory category = new ProductCategory(new ProductCategoryCreateDTO(name));
        if (deleted) category.delete();
        entityManager.persist(category);
        return category;
    }
}
