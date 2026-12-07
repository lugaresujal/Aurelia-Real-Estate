// All CMS content is stored in MongoDB and fetched from the backend API.
// Zero dummy seed records exist in the admin client.
import type { Row } from "../api/store";

export const SEED: { lists: Record<string, Row[]>; docs: Record<string, any> } = {
  lists: {},
  docs: {},
};
