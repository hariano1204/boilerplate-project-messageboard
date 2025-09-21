'use strict';

const { ObjectId } = require('mongodb');

class ThreadController {
  constructor(db) {
    this.db = db;
    this.collection = db.collection('threads');
  }

  // Crear un nuevo hilo
  async createThread(board, text, deletePassword) {
    const newThread = {
      _id: new ObjectId(),
      text: text,
      created_on: new Date(),
      bumped_on: new Date(),
      reported: false,
      delete_password: deletePassword,
      replies: [],
      board: board
    };

    await this.collection.insertOne(newThread);
    return {
      _id: newThread._id.toString(),
      text: newThread.text,
      created_on: newThread.created_on,
      bumped_on: newThread.bumped_on,
      replies: []
    };
  }

  // Obtener los 10 hilos más recientes con sus 3 respuestas más recientes
  async getRecentThreads(board) {
    const threads = await this.collection
      .find({ board: board }, {
        projection: {
          delete_password: 0,
          reported: 0,
          board: 0
        }
      })
      .sort({ bumped_on: -1 })
      .limit(10)
      .toArray();

    return threads.map(thread => ({
      _id: thread._id.toString(),
      text: thread.text,
      created_on: thread.created_on,
      bumped_on: thread.bumped_on,
      replies: (thread.replies || [])
        .sort((a, b) => b.created_on - a.created_on)
        .slice(0, 3)
        .map(reply => ({
          _id: reply._id.toString(),
          text: reply.text,
          created_on: reply.created_on
        }))
    }));
  }

  // Reportar un hilo
  async reportThread(board, threadId) {
    await this.collection.updateOne(
      { _id: new ObjectId(threadId), board: board },
      { $set: { reported: true } }
    );
    return 'reported';
  }

  // Eliminar un hilo
  async deleteThread(board, threadId, deletePassword) {
    const thread = await this.collection.findOne({
      _id: new ObjectId(threadId),
      board: board
    });

    if (!thread) {
      return 'incorrect password'; // FCC no quiere "Thread not found"
    }

    if (thread.delete_password !== deletePassword) {
      return 'incorrect password';
    }

    const result = await this.collection.deleteOne({
      _id: new ObjectId(threadId),
      board: board
    });

    return result.deletedCount === 1 ? 'success' : 'incorrect password';
  }

  // Obtener un hilo específico con todas sus respuestas
  async getThreadWithReplies(board, threadId) {
    const thread = await this.collection.findOne(
      { _id: new ObjectId(threadId), board: board },
      {
        projection: {
          delete_password: 0,
          reported: 0,
          board: 0
        }
      }
    );

    if (!thread) {
      return null;
    }

    return {
      _id: thread._id.toString(),
      text: thread.text,
      created_on: thread.created_on,
      bumped_on: thread.bumped_on,
      replies: (thread.replies || []).map(reply => ({
        _id: reply._id.toString(),
        text: reply.text,
        created_on: reply.created_on
      }))
    };
  }
}

module.exports = ThreadController;
