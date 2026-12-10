const mongoose = require("mongoose");

const headerSchema = new mongoose.Schema(
  {
    key: { type: String, default: "" },
    value: { type: String, default: "" },
    enabled: { type: Boolean, default: true },
  },
  { _id: false, id: false }
);

const requestSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    folderId: { type: String, default: null },
    name: { type: String, default: "Untitled Request" },
    description: { type: String, default: "" },
    method: { type: String, default: "GET" },
    url: { type: String, default: "" },
    headers: { type: [headerSchema], default: [] },
    body: { type: String, default: "" },
    bodyType: {
      type: String,
      enum: ["json", "text", "none"],
      default: "none",
    },
    auth: { type: mongoose.Schema.Types.Mixed, default: undefined },
  },
  { _id: false, id: false }
);

const folderSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    name: { type: String, default: "New folder" },
    parentId: { type: String, default: null },
    open: { type: Boolean, default: true },
  },
  { _id: false, id: false }
);

const collectionSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    name: { type: String, default: "Untitled Collection" },
    description: { type: String, default: "" },
    open: { type: Boolean, default: true },
    updatedAt: { type: Number, default: () => Date.now() },
    folders: { type: [folderSchema], default: [] },
    requests: { type: [requestSchema], default: [] },
  },
  { _id: false, id: false }
);

const envVariableSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    key: { type: String, default: "" },
    value: { type: String, default: "" },
    secret: { type: Boolean, default: false },
    enabled: { type: Boolean, default: true },
    description: { type: String, default: "" },
  },
  { _id: false, id: false }
);

const environmentSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    name: { type: String, default: "New Environment" },
    color: { type: String, default: "#8bd39a" },
    variables: { type: [envVariableSchema], default: [] },
  },
  { _id: false, id: false }
);

const workspaceSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, default: "", maxlength: 500 },
    isDefault: { type: Boolean, default: false },
    activeEnvironmentId: { type: String, default: "" },
    collections: { type: [collectionSchema], default: [] },
    environments: { type: [environmentSchema], default: [] },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Workspace", workspaceSchema);
