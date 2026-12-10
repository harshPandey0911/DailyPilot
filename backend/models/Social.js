import mongoose from "mongoose";

const { Schema } = mongoose;
const id = (extra = {}) => ({ type: Schema.Types.ObjectId, required: true, ...extra });

// One shared activity, workout, streak or plain post. `stats` is built by the server from the user's own logs.
const postSchema = new Schema(
  {
    userId: id({ index: true }),
    kind: { type: String, enum: ["activity", "workout", "streak", "text"], required: true },
    text: { type: String, default: "" },
    photo: { type: String, default: "" }, // small JPEG/PNG/WebP data URL (move to cloud storage when the app grows)
    stats: { type: Schema.Types.Mixed, default: {} },
    likes: [{ type: Schema.Types.ObjectId }], // kudos
    commentCount: { type: Number, default: 0 },
  },
  { timestamps: true, minimize: false }
);
postSchema.index({ createdAt: -1 });

const commentSchema = new Schema({ postId: id({ index: true }), userId: id(), text: { type: String, required: true } }, { timestamps: true });

const followSchema = new Schema({ followerId: id(), followeeId: id() }, { timestamps: true });
followSchema.index({ followerId: 1, followeeId: 1 }, { unique: true });
followSchema.index({ followeeId: 1 });

export const Post = mongoose.model("Post", postSchema);
export const Comment = mongoose.model("Comment", commentSchema);
export const Follow = mongoose.model("Follow", followSchema);
