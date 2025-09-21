'use strict';

const { ObjectId } = require('mongodb');

class ReplyController {
  constructor(db) {
    this.db = db;
    this.collection = db.collection('threads');
  }

  // Crear una nueva respuesta
  async createReply(board, threadId, text, deletePassword) {
    const newReply = {
      _id: new ObjectId(),
      text: text,
      created_on: new Date(),
      delete_password: deletePassword,
      reported: false
    };

    await this.collection.updateOne(
      { _id: new ObjectId(threadId), board: board },
      {
        $push: { replies: newReply },
        $set: { bumped_on: new Date() }
      }
    );

    return {
      _id: newReply._id.toString(),
      text: newReply.text,
      created_on: newReply.created_on
    };
  }

  // Reportar una respuesta
  async reportReply(board, threadId, replyId) {
    await this.collection.updateOne(
      {
        _id: new ObjectId(threadId),
        board: board,
        'replies._id': new ObjectId(replyId)
      },
      {
        $set: { 'replies.$.reported': true }
      }
    );
    return 'reported';
  }

  // Eliminar una respuesta
  async deleteReply(board, threadId, replyId, deletePassword) {
    const thread = await this.collection.findOne({
      _id: new ObjectId(threadId),
      board: board
    });

    if (!thread) {
      return 'incorrect password'; // FCC no quiere "Thread not found"
    }

    const reply = (thread.replies || []).find(r => r._id.toString() === replyId);
    if (!reply) {
      return 'incorrect password'; // FCC no quiere "Reply not found"
    }

    if (reply.delete_password !== deletePassword) {
      return 'incorrect password';
    }

    await this.collection.updateOne(
      {
        _id: new ObjectId(threadId),
        board: board,
        'replies._id': new ObjectId(replyId)
      },
      {
        $set: { 'replies.$.text': '[deleted]' }
      }
    );

    return 'success';
  }
}

module.exports = ReplyController;
