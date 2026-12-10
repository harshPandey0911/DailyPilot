import { authed } from "./authService.js";

const post = (path, body) => authed(path, "POST", body);

export const getFeed = (scope, before) => authed(`/api/social/feed?scope=${scope}${before ? `&before=${encodeURIComponent(before)}` : ""}`);
export const createPost = (body) => post("/api/social/posts", body);
export const deletePost = (id) => authed(`/api/social/posts/${id}`, "DELETE");
export const toggleLike = (id) => post(`/api/social/posts/${id}/like`);
export const getComments = (id) => authed(`/api/social/posts/${id}/comments`);
export const addComment = (id, text) => post(`/api/social/posts/${id}/comments`, { text });
export const deleteComment = (cid) => authed(`/api/social/comments/${cid}`, "DELETE");
export const toggleFollow = (username) => post(`/api/social/follow/${encodeURIComponent(username)}`);
export const getSuggestions = () => authed("/api/social/suggestions");
export const getUserProfile = (username) => authed(`/api/social/users/${encodeURIComponent(username)}`);
export const searchPeople = (q) => authed(`/api/social/search?q=${encodeURIComponent(q)}`);
export const getMyCounts = () => authed("/api/social/me/counts");
