'use strict';

const ThreadController = require('../controllers/threadController');
const ReplyController = require('../controllers/replyController');
const { ObjectId } = require('mongodb');

function isValidObjectId(id) {
  if (!id || typeof id !== 'string') return false;
  return /^[0-9a-fA-F]{24}$/.test(id);
}

module.exports = function (app) {
  app.use((req, res, next) => {
    if (app.locals.db) {
      req.threadController = new ThreadController(app.locals.db);
      req.replyController = new ReplyController(app.locals.db);
    }
    next();
  });

  // THREADS ROUTES
  app.route('/api/threads/:board')
    // GET - Obtener los 10 hilos más recientes con 3 respuestas cada uno
    .get(async (req, res) => {
      try {
        const board = req.params.board;
        const threads = await req.threadController.getRecentThreads(board);

        // Sanear salida: quitar delete_password y reported
        const sanitized = threads.map(t => ({
          _id: t._id,
          text: t.text,
          created_on: t.created_on,
          bumped_on: t.bumped_on,
          replies: (t.replies || [])
            .slice(-3)
            .map(r => ({
              _id: r._id,
              text: r.text,
              created_on: r.created_on
            }))
        }));

        res.json(sanitized);
      } catch (error) {
        console.error('Error getting threads:', error.message);
        res.status(500).json({ error: 'Internal server error' });
      }
    })
    // POST - Crear un nuevo hilo
    .post(async (req, res) => {
      try {
        const { text, delete_password } = req.body;
        const board = req.params.board;

        if (!text || !delete_password) {
          return res.status(400).json({ error: 'Missing required fields' });
        }

        await req.threadController.createThread(board, text.trim(), delete_password);
        res.redirect(303, `/b/${board}/`);
      } catch (error) {
        console.error('Error creating thread:', error.message);
        res.status(500).json({ error: 'Internal server error' });
      }
    })
    // PUT - Reportar un hilo
    .put(async (req, res) => {
      try {
        const { thread_id } = req.body;
        const board = req.params.board;
        if (!isValidObjectId(thread_id)) return res.status(400).json({ error: 'Invalid thread_id' });

        const result = await req.threadController.reportThread(board, thread_id);
        res.send(result);
      } catch (error) {
        res.status(500).json({ error: 'Internal server error' });
      }
    })
    // DELETE - Eliminar un hilo
    .delete(async (req, res) => {
      try {
        const { thread_id, delete_password } = req.body;
        const board = req.params.board;
        if (!isValidObjectId(thread_id)) return res.status(400).json({ error: 'Invalid thread_id' });

        const result = await req.threadController.deleteThread(board, thread_id, delete_password);
        res.send(result);
      } catch (error) {
        res.status(500).json({ error: 'Internal server error' });
      }
    });

  // REPLIES ROUTES
  app.route('/api/replies/:board')
    // GET - Obtener un hilo con todas sus respuestas
    .get(async (req, res) => {
      try {
        const { thread_id } = req.query;
        const board = req.params.board;
        if (!isValidObjectId(thread_id)) return res.status(400).json({ error: 'Invalid thread_id' });

        const thread = await req.threadController.getThreadWithReplies(board, thread_id);
        if (!thread) return res.status(404).json({ error: 'Thread not found' });

        // Sanear salida: quitar delete_password y reported
        const sanitized = {
          _id: thread._id,
          text: thread.text,
          created_on: thread.created_on,
          bumped_on: thread.bumped_on,
          replies: (thread.replies || []).map(r => ({
            _id: r._id,
            text: r.text,
            created_on: r.created_on
          }))
        };

        res.json(sanitized);
      } catch (error) {
        console.error('Error getting thread with replies:', error.message);
        res.status(500).json({ error: 'Internal server error' });
      }
    })
    // POST - Crear respuesta
    .post(async (req, res) => {
      try {
        const { thread_id, text, delete_password } = req.body;
        const board = req.params.board;
        if (!isValidObjectId(thread_id)) return res.status(400).json({ error: 'Invalid thread_id' });

        await req.replyController.createReply(board, thread_id, text.trim(), delete_password);
        res.redirect(303, `/b/${board}/${thread_id}`);
      } catch (error) {
        res.status(500).json({ error: 'Internal server error' });
      }
    })
    // PUT - Reportar respuesta
    .put(async (req, res) => {
      try {
        const { thread_id, reply_id } = req.body;
        const board = req.params.board;
        if (!isValidObjectId(thread_id) || !isValidObjectId(reply_id)) {
          return res.status(400).json({ error: 'Invalid IDs' });
        }

        const result = await req.replyController.reportReply(board, thread_id, reply_id);
        res.send(result);
      } catch (error) {
        res.status(500).json({ error: 'Internal server error' });
      }
    })
    // DELETE - Eliminar respuesta
    .delete(async (req, res) => {
      try {
        const { thread_id, reply_id, delete_password } = req.body;
        const board = req.params.board;
        if (!isValidObjectId(thread_id) || !isValidObjectId(reply_id)) {
          return res.status(400).json({ error: 'Invalid IDs' });
        }

        const result = await req.replyController.deleteReply(board, thread_id, reply_id, delete_password);
        res.send(result);
      } catch (error) {
        res.status(500).json({ error: 'Internal server error' });
      }
    });
};
