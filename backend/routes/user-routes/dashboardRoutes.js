import { Router } from "express";
import { addWalk, addWater, getDashboard, setMeal, setSleep, setWorkout } from "../../controllers/userControllers/dashboardController.js";

const router = Router();
router.get("/", getDashboard);
router.post("/walk", addWalk);
router.post("/water", addWater);
router.post("/meal", setMeal);
router.post("/sleep", setSleep);
router.post("/workout", setWorkout);

export default router;
