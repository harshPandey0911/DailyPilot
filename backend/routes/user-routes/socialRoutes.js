import { Router } from "express";
import {
  addComment, createPost, deleteComment, deletePost, getComments, getFeed, getMyCounts, getSuggestions, getUserProfile, searchUsers, toggleFollow, toggleLike,
} from "../../controllers/userControllers/socialController.js";
import { requireUser } from "../../middleware/userAuth.js";

const router = Router();
router.use(requireUser); // everything social needs a logged-in user

router.get("/feed", getFeed);
router.post("/posts", createPost);
router.delete("/posts/:id", deletePost);
router.post("/posts/:id/like", toggleLike);
router.get("/posts/:id/comments", getComments);
router.post("/posts/:id/comments", addComment);
router.delete("/comments/:cid", deleteComment);
router.post("/follow/:username", toggleFollow);
router.get("/suggestions", getSuggestions);
router.get("/search", searchUsers);
router.get("/me/counts", getMyCounts);
router.get("/users/:username", getUserProfile);

export default router;
