package com.moneyminder.domain.ledger.category;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.moneyminder.domain.ledger.category.application.port.in.dto.request.CategoryServiceCreateReq;
import com.moneyminder.domain.ledger.category.application.port.in.dto.request.CategoryServiceUpdateReq;
import com.moneyminder.domain.ledger.category.application.port.in.dto.response.CategoryServiceRes;
import com.moneyminder.domain.ledger.category.application.port.out.CategoryRepository;
import com.moneyminder.domain.ledger.category.application.service.CategoryService;
import com.moneyminder.domain.ledger.category.domain.Category;
import com.moneyminder.domain.ledger.category.domain.type.CategoryType;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.InvalidDataAccessApiUsageException;
import org.springframework.jdbc.core.JdbcTemplate;

@SpringBootTest
class CategoryServiceTest {

    @Autowired
    private CategoryService categoryService;

    @Autowired
    private CategoryRepository categoryRepository;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    private Category setupCategory;

    @BeforeEach
    void setUp() {
        jdbcTemplate.update("TRUNCATE TABLE category");
        jdbcTemplate.update("ALTER TABLE category ALTER COLUMN id RESTART WITH 1");
        setupCategory = categoryRepository.save(Category.builder()
                .categoryName("테스트이름")
                .categoryType(CategoryType.EXPENSE)
                .description("테스트설명")
                .userId(1L)
                .categoryCode("테스트코드")
                .isCustom(true)
                .build());
    }

    @Nested
    class 성공테스트 {

        @DisplayName("생성 - 성공적으로 카테고리를 생성한다")
        @Test
        void whenCreateCategory_thenCategoryIsCreated() {
            // given
            CategoryServiceCreateReq request = CategoryServiceCreateReq.builder()
                    .categoryName("카테고리")
                    .categoryType(CategoryType.EXPENSE)
                    .description("카테고리 설명")
                    .userId(3L)
                    .build();

            // when
            CategoryServiceRes createdCategory = categoryService.create(request);
            Category fetchedCategory = categoryRepository.findById(createdCategory.categoryId()).get();

            // then
            assertThat(fetchedCategory.getCategoryName()).isEqualTo("카테고리");
            assertThat(fetchedCategory.getCategoryType()).isEqualTo(CategoryType.EXPENSE);
            assertThat(fetchedCategory.getDescription()).isEqualTo("카테고리 설명");
            assertThat(fetchedCategory.isCustom()).isTrue();
        }

        @DisplayName("수정 - 기존 카테고리를 성공적으로 수정한다")
        @Test
        void whenUpdateCategory_thenCategoryIsUpdated() {
            // given
            CategoryServiceUpdateReq request = CategoryServiceUpdateReq.builder()
                    .categoryName("수정된 카테고리")
                    .categoryType(CategoryType.EXPENSE)
                    .description("수정된 카테고리 설명")
                    .userId(1L)
                    .categoryId(setupCategory.getId())
                    .build();

            // when
            CategoryServiceRes updatedCategory = categoryService.update(request);

            // then
            assertThat(updatedCategory.categoryName()).isEqualTo("수정된 카테고리");
            assertThat(updatedCategory.description()).isEqualTo("수정된 카테고리 설명");
        }

        @DisplayName("삭제 - 특정 카테고리를 성공적으로 삭제한다")
        @Test
        void whenDeleteCategory_thenCategoryIsDeleted() {
            // given
            Long categoryId = setupCategory.getId();
            Long userId = 1L;

            // when
            categoryService.delete(categoryId, userId);

            // then
            assertThat(categoryRepository.findById(categoryId)).isEmpty();
        }

        @DisplayName("조회 - ID로 카테고리를 성공적으로 조회한다")
        @Test
        void whenGetCategoryById_thenCategoryIsFound() {
            // given
            Long categoryId = setupCategory.getId();

            // when
            CategoryServiceRes category = categoryService.getById(categoryId, setupCategory.getUserId());

            // then
            assertThat(category.categoryName()).isEqualTo(setupCategory.getCategoryName());
            assertThat(category.description()).isEqualTo(setupCategory.getDescription());
        }

        @DisplayName("조회 - 코드로 카테고리를 성공적으로 조회한다")
        @Test
        void whenGetCategoryByCode_thenCategoryIsFound() {
            // given
            String categoryCode = setupCategory.getCategoryCode();

            // when
            CategoryServiceRes category = categoryService.getCategoryByCode(categoryCode);

            // then
            assertThat(category.categoryName()).isEqualTo(setupCategory.getCategoryName());
            assertThat(category.description()).isEqualTo(setupCategory.getDescription());
        }

        @DisplayName("조회 - 기본 카테고리를 성공적으로 조회한다")
        @Test
        void whenGetDefaultCategoryList_thenDefaultCategoriesAreFound() {
            //given
            categoryRepository.save(Category.builder()
                    .categoryName("기본카테고리")
                    .categoryType(CategoryType.EXPENSE)
                    .description("기본카테고리 설명")
                    .userId(3L)
                    .categoryCode("기본코드")
                    .isCustom(false)
                    .build());

            // when && then
            assertThat(categoryService.getDefaultCategories()).hasSize(1);
        }

        @DisplayName("조회 - 사용자 식별자로 카테고리를 성공적으로 조회한다")
        @Test
        void whenGetCategoryListByUserId_thenCategoriesAreFound() {
            //given
            categoryRepository.save(Category.builder()
                    .categoryName("유저카테고리")
                    .categoryType(CategoryType.EXPENSE)
                    .description("유저카테고리 설명")
                    .userId(3L)
                    .categoryCode("유저코드")
                    .isCustom(true)
                    .build());

            // when && then
            assertThat(categoryService.getCategoriesByUserId(3L)).hasSize(1);
        }

        @DisplayName("조회 - 기본 카테고리 + 사용자가 생성한 카테고리를 성공적으로 조회한다")
        @Test
        void whenGetCategoriesForUser_thenCategoriesAreFound() {
            //given
            categoryRepository.save(Category.builder()
                    .categoryName("유저카테고리")
                    .categoryType(CategoryType.EXPENSE)
                    .description("유저카테고리 설명")
                    .userId(3L)
                    .categoryCode("유저코드")
                    .isCustom(true)
                    .build());

            categoryRepository.save(Category.builder()
                    .categoryName("유저카테고리2")
                    .categoryType(CategoryType.EXPENSE)
                    .description("유저카테고리 설명")
                    .userId(Category.DEFAULT_USER_ID)
                    .categoryCode("유저코드2")
                    .isCustom(false)
                    .build());


            // when && then
            assertThat(categoryService.getByUserIdAndDefaultCategories(3L)).hasSize(2);
        }
    }

    @Nested
    class 예외테스트 {

        @DisplayName("생성 - 카테고리 생성 시 카테고리 이름이 비어있으면 예외가 발생한다")
        @Test
        void whenCreateCategoryWithEmptyCategoryName_thenThrowException() {
            // given
            CategoryServiceCreateReq request = CategoryServiceCreateReq.builder()
                    .categoryName("")
                    .categoryType(CategoryType.EXPENSE)
                    .description("카테고리 설명")
                    .userId(3L)
                    .build();

            // when && then
            assertThatThrownBy(() -> categoryService.create(request))
                    .isInstanceOf(IllegalArgumentException.class)
                    .hasMessage("categoryName must not be empty");
        }

        @DisplayName("생성 - 카테고리 생성 시 카테고리 타입이 비어있으면 예외가 발생한다")
        @Test
        void whenCreateCategoryWithEmptyCategoryType_thenThrowException() {
            // given
            CategoryServiceCreateReq request = CategoryServiceCreateReq.builder()
                    .categoryName("카테고리")
                    .description("카테고리 설명")
                    .userId(3L)
                    .build();

            // when && then
            assertThatThrownBy(() -> categoryService.create(request))
                    .isInstanceOf(IllegalArgumentException.class)
                    .hasMessage("categoryType must not be empty");
        }

        @DisplayName("생성 - 카테고리 생성 시 userId 가 없으면 예외가 발생한다")
        @Test
        void whenCreateCategoryWithEmptyUserId_thenThrowException() {
            // given
            CategoryServiceCreateReq request = CategoryServiceCreateReq.builder()
                    .categoryName("카테고리")
                    .categoryType(CategoryType.EXPENSE)
                    .description("카테고리 설명")
                    .build();

            // when && then
            assertThatThrownBy(() -> categoryService.create(request))
                    .isInstanceOf(IllegalArgumentException.class)
                    .hasMessage("userId must not be null");
        }

        @DisplayName("생성 - 카테고리 생성 시 설명이 비어있으면 예외가 발생한다")
        @Test
        void whenCreateCategoryWithEmptyDescription_thenThrowException() {
            // given
            CategoryServiceCreateReq request = CategoryServiceCreateReq.builder()
                    .categoryName("카테고리")
                    .categoryType(CategoryType.EXPENSE)
                    .userId(3L)
                    .build();

            // when && then
            assertThatThrownBy(() -> categoryService.create(request))
                    .isInstanceOf(IllegalArgumentException.class)
                    .hasMessage("description must not be empty");
        }

        @DisplayName("수정 - 카테고리 수정 시 카테고리 ID가 비어있으면 예외가 발생한다")
        @Test
        void whenUpdateCategoryWithEmptyCategoryId_thenThrowException() {
            // given
            CategoryServiceUpdateReq request = CategoryServiceUpdateReq.builder()
                    .categoryName("수정된 카테고리")
                    .categoryType(CategoryType.INCOME)
                    .description("수정된 카테고리 설명")
                    .userId(1L)
                    .build();

            // when && then
            assertThatThrownBy(() -> categoryService.update(request))
                    .isInstanceOf(InvalidDataAccessApiUsageException.class)
                    .hasMessage("The given id must not be null");
        }

        @DisplayName("수정 - 카테고리 수정 시 카테고리 ID로 카테고리를 찾을 수 없으면 예외가 발생한다")
        @Test
        void whenUpdateCategoryWithNotFoundCategory_thenThrowException() {
            // given
            CategoryServiceUpdateReq request = CategoryServiceUpdateReq.builder()
                    .categoryName("수정된 카테고리")
                    .categoryType(CategoryType.INCOME)
                    .description("수정된 카테고리 설명")
                    .userId(1L)
                    .categoryId(9999999L)
                    .build();

            // when && then
            assertThatThrownBy(() -> categoryService.update(request))
                    .isInstanceOf(BaseException.class)
                    .hasMessage(ResultCode.CATEGORY_NOT_FOUND.getMessage());
        }

        @DisplayName("수정 - 카테고리 수정 시 사용자가 다르면 예외가 발생한다")
        @Test
        void whenUpdateCategoryWithDifferentUserId_thenThrowException() {
            // given
            CategoryServiceUpdateReq request = CategoryServiceUpdateReq.builder()
                    .categoryName("수정된 카테고리")
                    .categoryType(CategoryType.INCOME)
                    .description("수정된 카테고리 설명")
                    .userId(2L)
                    .categoryId(setupCategory.getId())
                    .build();

            // when && then
            assertThatThrownBy(() -> categoryService.update(request))
                    .isInstanceOf(BaseException.class)
                    .hasMessage(ResultCode.CATEGORY_BOOK_FORBIDDEN.getMessage());
        }

        @DisplayName("삭제 - 카테고리 삭제 시 카테고리를 찾을 수 없으면 예외가 발생한다")
        @Test
        void whenDeleteCategoryWithNotFoundCategory_thenThrowException() {
            // given
            Long categoryId = 9999999L;
            Long userId = 1L;

            // when && then
            assertThatThrownBy(() -> categoryService.delete(categoryId, userId))
                    .isInstanceOf(BaseException.class)
                    .hasMessage(ResultCode.CATEGORY_NOT_FOUND.getMessage());
        }

        @DisplayName("삭제 - 카테고리 삭제 시 사용자가 다르면 예외가 발생한다")
        @Test
        void whenDeleteCategoryWithDifferentUserId_thenThrowException() {
            // given
            Long categoryId = setupCategory.getId();
            Long userId = 2L;

            // when && then
            assertThatThrownBy(() -> categoryService.delete(categoryId, userId))
                    .isInstanceOf(BaseException.class)
                    .hasMessage(ResultCode.CATEGORY_BOOK_FORBIDDEN.getMessage());
        }

        @DisplayName("수정 - 수입·지출 구분은 바꿀 수 없고 이름도 그대로 남는다")
        @Test
        void whenUpdateCategoryType_thenThrowExceptionAndUnchanged() {
            CategoryServiceUpdateReq request = CategoryServiceUpdateReq.builder()
                    .categoryName("바꾼 이름")
                    .categoryType(CategoryType.INCOME)
                    .description("설명")
                    .userId(setupCategory.getUserId())
                    .categoryId(setupCategory.getId())
                    .build();

            assertThatThrownBy(() -> categoryService.update(request))
                    .isInstanceOf(BaseException.class)
                    .hasMessage(ResultCode.CATEGORY_TYPE_IMMUTABLE.getMessage());

            Category stored = categoryRepository.getById(setupCategory.getId());
            assertThat(stored.getCategoryType()).isEqualTo(CategoryType.EXPENSE);
            assertThat(stored.getCategoryName()).isEqualTo(setupCategory.getCategoryName());
        }

        @DisplayName("조회 - 남의 카테고리는 식별자를 알아도 조회하지 못한다")
        @Test
        void whenGetCategoryByIdOfOthers_thenThrowException() {
            Long strangerId = setupCategory.getUserId() + 1000;

            assertThatThrownBy(() -> categoryService.getById(setupCategory.getId(), strangerId))
                    .isInstanceOf(BaseException.class)
                    .hasMessage(ResultCode.CATEGORY_BOOK_FORBIDDEN.getMessage());
        }

        @DisplayName("조회 - 카테고리 조회 시 카테고리를 찾을 수 없으면 예외가 발생한다")
        @Test
        void whenGetCategoryByIdWithNotFoundCategory_thenThrowException() {
            // given
            Long categoryId = 99999999L;

            // when && then
            assertThatThrownBy(() -> categoryService.getById(categoryId, 1L))
                    .isInstanceOf(BaseException.class)
                    .hasMessage(ResultCode.CATEGORY_NOT_FOUND.getMessage());
        }

        @DisplayName("조회 - 카테고리 조회 시 카테고리를 찾을 수 없으면 예외가 발생한다")
        @Test
        void whenGetCategoryByCodeWithNotFoundCategory_thenThrowException() {
            // given
            String categoryCode = "없는코드";

            // when && then
            assertThatThrownBy(() -> categoryService.getCategoryByCode(categoryCode))
                    .isInstanceOf(BaseException.class)
                    .hasMessage(ResultCode.CATEGORY_NOT_FOUND.getMessage());
        }
    }
}
