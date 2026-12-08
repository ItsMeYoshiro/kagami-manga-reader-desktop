import { gql } from 'graphql-request'

/**
 * Suwayomi's categories, the same ones Mihon has (and a backup carries).
 * `default` marks the built-in bucket for uncategorised titles, which the
 * interface never shows: "no category" is not a category to pick.
 */
export const CATEGORIES_QUERY = gql`
  query Categories {
    categories {
      nodes {
        id
        name
        order
        default
        mangas {
          totalCount
        }
      }
    }
  }
`

export const CREATE_CATEGORY_MUTATION = gql`
  mutation CreateCategory($name: String!) {
    createCategory(input: { name: $name }) {
      category {
        id
        name
      }
    }
  }
`

export const UPDATE_CATEGORY_MUTATION = gql`
  mutation UpdateCategory($id: Int!, $name: String!) {
    updateCategory(input: { id: $id, patch: { name: $name } }) {
      category {
        id
        name
      }
    }
  }
`

export const UPDATE_CATEGORY_ORDER_MUTATION = gql`
  mutation UpdateCategoryOrder($id: Int!, $position: Int!) {
    updateCategoryOrder(input: { id: $id, position: $position }) {
      categories {
        id
        order
      }
    }
  }
`

export const DELETE_CATEGORY_MUTATION = gql`
  mutation DeleteCategory($id: Int!) {
    deleteCategory(input: { categoryId: $id }) {
      category {
        id
      }
    }
  }
`

export const UPDATE_MANGA_CATEGORIES_MUTATION = gql`
  mutation UpdateMangaCategories($id: Int!, $add: [Int!], $remove: [Int!]) {
    updateMangaCategories(
      input: { id: $id, patch: { addToCategories: $add, removeFromCategories: $remove } }
    ) {
      manga {
        id
        categories {
          nodes {
            id
          }
        }
      }
    }
  }
`
