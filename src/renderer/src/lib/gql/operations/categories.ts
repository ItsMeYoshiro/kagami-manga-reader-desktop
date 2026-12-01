import { gql } from 'graphql-request'

export const CATEGORIES_QUERY = gql`
  query LibraryCategories {
    categories { nodes { id name default order mangas { totalCount } } }
  }
`

export const CREATE_CATEGORY_MUTATION = gql`
  mutation CreateLibraryCategory($name: String!) {
    createCategory(input: { name: $name }) { category { id name } }
  }
`

export const CHANGE_MANGA_CATEGORY_MUTATION = gql`
  mutation ChangeMangaCategory($id: Int!, $add: [Int!], $remove: [Int!]) {
    updateMangaCategories(input: { id: $id, patch: { addToCategories: $add, removeFromCategories: $remove } }) {
      manga { id categories { nodes { id } } }
    }
  }
`
