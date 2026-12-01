import { matchRoutes } from "react-router-dom";
import { expect, it } from "vitest";
import { router } from "./routes";

it("keeps the bootcamp page out of the public routes", () => {
  expect(matchRoutes(router.routes, "/camp")).toBeNull();
});
