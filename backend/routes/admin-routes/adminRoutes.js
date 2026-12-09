import { Router } from "express";
import { getAdminConfig, saveAdminConfig } from "../../controllers/userControllers/dashboardController.js";
import { adminLogin, requireAdmin } from "../../middleware/adminAuth.js";

const router = Router();
router.post("/login", adminLogin);
router.get("/dashboard", requireAdmin, getAdminConfig);
router.put("/dashboard", requireAdmin, saveAdminConfig);

export default router;
