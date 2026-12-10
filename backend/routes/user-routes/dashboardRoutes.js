import { Router } from "express";
import { addActivity, addFood, removeFood, addWalk, addWater, getDashboard, setMeal, setSleep, setWorkout } from "../../controllers/userControllers/dashboardController.js";

const router = Router();
router.get("/", getDashboard);
router.post("/walk", addWalk);
router.post("/water", addWater);
router.post("/meal", setMeal);
router.post("/sleep", setSleep);
router.post("/food", addFood);
router.post("/food/remove", removeFood);
router.post("/activity", addActivity);
router.post("/workout", setWorkout);

export default router;
