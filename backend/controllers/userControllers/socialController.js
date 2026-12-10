import mongoose from "mongoose";
import { Comment, Follow, Post } from "../../models/Social.js";
import { DailyLog } from "../../models/Dashboard.js";
import { User } from "../../models/User.js";
import { ValidationError } from "../../services/dashboardConfig.js";
import { cleanPhoto, cleanText, serializePost, statsFromActivity, statsFromWorkout } from "../../services/socialInput.js";
import { dashboardFor, handle, loadConfig } from "./dashboardController.js";

const PAGE = 10;
const MAX_POSTS_PER_HOUR = 20;
const fail = (status, message) => Object.assign(new Error(message), { status });
const oid = (v) => (mongoose.isValidObjectId(v) ? new mongoose.Types.ObjectId(v) : null);

const currentUser = async (req) => {
  const user = oid(req.userId) && (await User.findById(req.userId));
  if (!user) throw fail(401, "Please log in again.");
  return user;
};

/** id -> { name, username, gender } for everyone mentioned in a list. */
async function peopleFor(ids) {
  const unique = [...new Set(ids.map(String))].map(oid).filter(Boolean);
  const users = await User.find({ _id: { $in: unique } }).select("name username gender").lean();
  return new Map(users.map((u) => [String(u._id), { name: u.name, username: u.username, gender: u.gender }]));
}
const followCounts = async (userId) => ({
  followers: await Follow.countDocuments({ followeeId: userId }),
  following: await Follow.countDocuments({ followerId: userId }),
});

/** scope=following: me + people I follow. scope=all: everyone (Discover). Newest first, `before` = last createdAt. */
export const getFeed = handle(async (req, res) => {
  const me = await currentUser(req);
  const filter = {};
  if (req.query.scope !== "all") {
    const following = await Follow.find({ followerId: me._id }).distinct("followeeId");
    filter.userId = { $in: [me._id, ...following] };
  }
  const before = new Date(String(req.query.before ?? ""));
  if (!Number.isNaN(before.getTime())) filter.createdAt = { $lt: before };

  const rows = await Post.find(filter).sort({ createdAt: -1 }).limit(PAGE + 1).lean();
  const posts = rows.slice(0, PAGE);
  const people = await peopleFor(posts.map((p) => p.userId));
  res.json({
    posts: posts.map((p) => serializePost(p, people, me._id)),
    next: rows.length > PAGE ? posts.at(-1).createdAt : null,
  });
});

export const createPost = handle(async (req, res) => {
  const me = await currentUser(req);
  const b = req.body ?? {};
  const kind = String(b.kind ?? "");
  if (!["activity", "workout", "streak", "text"].includes(kind)) throw new ValidationError("Choose what to share.");
  const text = cleanText(b.text, "Caption", 500, false);
  const photo = cleanPhoto(b.photo);
  if (kind === "text" && !text && !photo) throw new ValidationError("Write something or add a photo.");

  const since = new Date(Date.now() - 3600_000);
  if ((await Post.countDocuments({ userId: me._id, createdAt: { $gt: since } })) >= MAX_POSTS_PER_HOUR) throw fail(429, "You're posting too fast. Try again later.");

  let stats = {};
  if (kind !== "text") {
    const date = String(b.date ?? "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) throw new ValidationError("Invalid date.");
    const log = await DailyLog.findOne({ clientId: me.clientId, date }).lean();
    if (kind === "activity") {
      const a = log?.activities?.[Number(b.index)];
      if (!a) throw new ValidationError("That activity was not found.");
      stats = statsFromActivity(a);
    } else if (kind === "workout") {
      if (!log?.workoutDone) throw new ValidationError("Finish your workout first, then share it.");
      const { workouts } = await loadConfig();
      const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
      const plan = workouts.find((w) => w.day === weekday) ?? workouts.find((w) => w.day === -1);
      stats = statsFromWorkout(plan?.title ?? "Workout", log);
    } else {
      const { streak } = await dashboardFor({ clientId: me.clientId, date });
      if (streak < 1) throw new ValidationError("You don't have a streak yet.");
      stats = { days: streak };
    }
  }
  const post = await Post.create({ userId: me._id, kind, text, photo, stats });
  const people = await peopleFor([me._id]);
  res.status(201).json({ post: serializePost(post.toObject(), people, me._id) });
});

export const deletePost = handle(async (req, res) => {
  const me = await currentUser(req);
  const id = oid(req.params.id);
  const gone = id && (await Post.findOneAndDelete({ _id: id, userId: me._id }));
  if (!gone) throw fail(404, "Post not found.");
  await Comment.deleteMany({ postId: id });
  res.json({ ok: true });
});

export const toggleLike = handle(async (req, res) => {
  const me = await currentUser(req);
  const id = oid(req.params.id);
  const post = id && (await Post.findById(id).select("likes"));
  if (!post) throw fail(404, "Post not found.");
  const liked = !post.likes.some((u) => String(u) === String(me._id));
  const updated = await Post.findByIdAndUpdate(id, liked ? { $addToSet: { likes: me._id } } : { $pull: { likes: me._id } }, { new: true }).select("likes");
  res.json({ liked, likes: updated.likes.length });
});

export const getComments = handle(async (req, res) => {
  const me = await currentUser(req);
  const id = oid(req.params.id);
  if (!id) throw fail(404, "Post not found.");
  const rows = await Comment.find({ postId: id }).sort({ createdAt: 1 }).limit(100).lean();
  const people = await peopleFor(rows.map((c) => c.userId));
  res.json({ comments: rows.map((c) => ({ id: String(c._id), text: c.text, createdAt: c.createdAt, user: people.get(String(c.userId)) ?? { name: "Deleted user", username: "" }, mine: String(c.userId) === String(me._id) })) });
});

export const addComment = handle(async (req, res) => {
  const me = await currentUser(req);
  const id = oid(req.params.id);
  if (!id || !(await Post.exists({ _id: id }))) throw fail(404, "Post not found.");
  const text = cleanText(req.body?.text, "Comment", 300, true);
  const comment = await Comment.create({ postId: id, userId: me._id, text });
  const post = await Post.findByIdAndUpdate(id, { $inc: { commentCount: 1 } }, { new: true }).select("commentCount");
  res.status(201).json({ comment: { id: String(comment._id), text, createdAt: comment.createdAt, user: { name: me.name, username: me.username }, mine: true }, comments: post.commentCount });
});

export const deleteComment = handle(async (req, res) => {
  const me = await currentUser(req);
  const cid = oid(req.params.cid);
  const gone = cid && (await Comment.findOneAndDelete({ _id: cid, userId: me._id }));
  if (!gone) throw fail(404, "Comment not found.");
  const post = await Post.findByIdAndUpdate(gone.postId, { $inc: { commentCount: -1 } }, { new: true }).select("commentCount");
  res.json({ comments: Math.max(0, post?.commentCount ?? 0) });
});

export const toggleFollow = handle(async (req, res) => {
  const me = await currentUser(req);
  const target = await User.findOne({ username: String(req.params.username).toLowerCase() }).select("_id");
  if (!target) throw fail(404, "Person not found.");
  if (String(target._id) === String(me._id)) throw new ValidationError("You can't follow yourself.");
  const gone = await Follow.findOneAndDelete({ followerId: me._id, followeeId: target._id });
  if (!gone) await Follow.create({ followerId: me._id, followeeId: target._id }).catch((e) => { if (e?.code !== 11000) throw e; });
  res.json({ following: !gone, followers: await Follow.countDocuments({ followeeId: target._id }) });
});

/** People you don't follow yet, newest members first. */
export const getSuggestions = handle(async (req, res) => {
  const me = await currentUser(req);
  const following = await Follow.find({ followerId: me._id }).distinct("followeeId");
  const users = await User.find({ _id: { $nin: [me._id, ...following] } }).sort({ createdAt: -1 }).limit(8).select("name username gender").lean();
  const people = await Promise.all(users.map(async (u) => ({ id: String(u._id), name: u.name, username: u.username, gender: u.gender, followers: await Follow.countDocuments({ followeeId: u._id }), posts: await Post.countDocuments({ userId: u._id }) })));
  res.json({ people });
});

export const getUserProfile = handle(async (req, res) => {
  const me = await currentUser(req);
  const user = await User.findOne({ username: String(req.params.username).toLowerCase() }).select("name username gender createdAt").lean();
  if (!user) throw fail(404, "Person not found.");
  const rows = await Post.find({ userId: user._id }).sort({ createdAt: -1 }).limit(30).lean();
  const people = new Map([[String(user._id), { name: user.name, username: user.username, gender: user.gender }]]);
  res.json({
    user: { id: String(user._id), name: user.name, username: user.username, gender: user.gender, ...(await followCounts(user._id)), posts: await Post.countDocuments({ userId: user._id }), isMe: String(user._id) === String(me._id), iFollow: Boolean(await Follow.exists({ followerId: me._id, followeeId: user._id })) },
    posts: rows.map((p) => serializePost(p, people, me._id)),
  });
});

/** Find people whose username starts with the text, or whose name has a word starting with it. */
export const searchUsers = handle(async (req, res) => {
  const me = await currentUser(req);
  const q = String(req.query.q ?? "").trim().slice(0, 30);
  if (q.length < 2) return res.json({ people: [] });
  const esc = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const users = await User.find({ _id: { $ne: me._id }, $or: [{ username: new RegExp(`^${esc}`, "i") }, { name: new RegExp(`(^|\\s)${esc}`, "i") }] }).limit(20).select("name username gender").lean();
  const followed = new Set((await Follow.find({ followerId: me._id, followeeId: { $in: users.map((u) => u._id) } }).distinct("followeeId")).map(String));
  res.json({ people: users.map((u) => ({ id: String(u._id), name: u.name, username: u.username, gender: u.gender, iFollow: followed.has(String(u._id)) })) });
});

export const getMyCounts = handle(async (req, res) => {
  const me = await currentUser(req);
  res.json({ ...(await followCounts(me._id)), posts: await Post.countDocuments({ userId: me._id }) });
});
