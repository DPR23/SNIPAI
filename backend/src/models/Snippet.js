const mongoose = require('mongoose');

const snippetSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true },
    language: { type: String, required: true },
    code: { type: String, required: true },
    tags: [{ type: String }],
    aiExplanation: { type: String, default: '' },
    isFavorite: { type: Boolean, default: false },
    // Present only while the snippet is shared.
    shareId: { type: String },
    // The snippet's meaning as a list of numbers, used by smart search.
    embedding: { type: [Number], default: undefined, select: false },
  },
  { timestamps: true },
);

// Matches the dashboard query exactly: one user's snippets, newest first.
snippetSchema.index({ userId: 1, updatedAt: -1 });
snippetSchema.index({ shareId: 1 }, { unique: true, sparse: true });

module.exports = mongoose.model('Snippet', snippetSchema);
