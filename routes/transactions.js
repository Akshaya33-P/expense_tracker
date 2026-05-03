const express = require('express');
const mysql = require('mysql2/promise');
const authenticateToken = require('../middleware/auth');

const router = express.Router();

// All routes require authentication
router.use(authenticateToken);

const pool = require('../db');


/**
 * GET /api/transactions
 * List transactions with optional filters: type, category, startDate, endDate
 */
router.get('/', async (req, res) => {
    try {
        const { type, category, startDate, endDate } = req.query;
        let query = 'SELECT * FROM transactions WHERE user_id = ?';
        const params = [req.user.id];

        if (type && (type === 'income' || type === 'expense')) {
            query += ' AND type = ?';
            params.push(type);
        }

        if (category) {
            query += ' AND category = ?';
            params.push(category);
        }

        if (startDate) {
            query += ' AND date >= ?';
            params.push(startDate);
        }

        if (endDate) {
            query += ' AND date <= ?';
            params.push(endDate);
        }

        query += ' ORDER BY date DESC, created_at DESC';

        const [rows] = await pool.query(query, params);
        res.json({ transactions: rows });

    } catch (err) {
        console.error('Get transactions error:', err);
        res.status(500).json({ error: 'Server error.' });
    }
});

/**
 * GET /api/transactions/summary
 * Get total income, total expenses, and balance
 */
router.get('/summary', async (req, res) => {
    try {
        const [rows] = await pool.query(
            `SELECT 
                COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) AS totalIncome,
                COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS totalExpenses
            FROM transactions WHERE user_id = ?`,
            [req.user.id]
        );

        const { totalIncome, totalExpenses } = rows[0];
        const balance = parseFloat(totalIncome) - parseFloat(totalExpenses);

        res.json({
            totalIncome: parseFloat(totalIncome),
            totalExpenses: parseFloat(totalExpenses),
            balance: balance
        });

    } catch (err) {
        console.error('Get summary error:', err);
        res.status(500).json({ error: 'Server error.' });
    }
});

/**
 * GET /api/transactions/analytics
 * Get monthly breakdown and category totals for charts
 */
router.get('/analytics', async (req, res) => {
    try {
        // Monthly breakdown (last 6 months)
        const [monthly] = await pool.query(
            `SELECT 
                DATE_FORMAT(date, '%Y-%m') AS month,
                SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END) AS income,
                SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) AS expenses
            FROM transactions 
            WHERE user_id = ? AND date >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)
            GROUP BY DATE_FORMAT(date, '%Y-%m')
            ORDER BY month ASC`,
            [req.user.id]
        );

        // Category breakdown (expenses only)
        const [categories] = await pool.query(
            `SELECT category, SUM(amount) AS total
            FROM transactions 
            WHERE user_id = ? AND type = 'expense'
            GROUP BY category
            ORDER BY total DESC`,
            [req.user.id]
        );

        res.json({ monthly, categories });

    } catch (err) {
        console.error('Get analytics error:', err);
        res.status(500).json({ error: 'Server error.' });
    }
});

/**
 * POST /api/transactions
 * Create a new transaction
 */
router.post('/', async (req, res) => {
    try {
        const { type, category, amount, description, date } = req.body;

        // Validation
        if (!type || !category || !amount || !date) {
            return res.status(400).json({ error: 'Type, category, amount, and date are required.' });
        }

        if (type !== 'income' && type !== 'expense') {
            return res.status(400).json({ error: 'Type must be income or expense.' });
        }

        if (isNaN(amount) || parseFloat(amount) <= 0) {
            return res.status(400).json({ error: 'Amount must be a positive number.' });
        }

        const [result] = await pool.query(
            'INSERT INTO transactions (user_id, type, category, amount, description, date) VALUES (?, ?, ?, ?, ?, ?)',
            [req.user.id, type, category, parseFloat(amount), description || '', date]
        );

        const [newTransaction] = await pool.query(
            'SELECT * FROM transactions WHERE id = ?',
            [result.insertId]
        );

        res.status(201).json({
            message: 'Transaction added successfully!',
            transaction: newTransaction[0]
        });

    } catch (err) {
        console.error('Create transaction error:', err);
        res.status(500).json({ error: 'Server error.' });
    }
});

/**
 * PUT /api/transactions/:id
 * Update an existing transaction
 */
router.put('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { type, category, amount, description, date } = req.body;

        // Check ownership
        const [existing] = await pool.query(
            'SELECT * FROM transactions WHERE id = ? AND user_id = ?',
            [id, req.user.id]
        );

        if (existing.length === 0) {
            return res.status(404).json({ error: 'Transaction not found.' });
        }

        // Validation
        if (type && type !== 'income' && type !== 'expense') {
            return res.status(400).json({ error: 'Type must be income or expense.' });
        }

        if (amount && (isNaN(amount) || parseFloat(amount) <= 0)) {
            return res.status(400).json({ error: 'Amount must be a positive number.' });
        }

        const updatedFields = {
            type: type || existing[0].type,
            category: category || existing[0].category,
            amount: amount ? parseFloat(amount) : existing[0].amount,
            description: description !== undefined ? description : existing[0].description,
            date: date || existing[0].date
        };

        await pool.query(
            'UPDATE transactions SET type = ?, category = ?, amount = ?, description = ?, date = ? WHERE id = ? AND user_id = ?',
            [updatedFields.type, updatedFields.category, updatedFields.amount, updatedFields.description, updatedFields.date, id, req.user.id]
        );

        const [updated] = await pool.query('SELECT * FROM transactions WHERE id = ?', [id]);

        res.json({
            message: 'Transaction updated successfully!',
            transaction: updated[0]
        });

    } catch (err) {
        console.error('Update transaction error:', err);
        res.status(500).json({ error: 'Server error.' });
    }
});

/**
 * DELETE /api/transactions/:id
 * Delete a transaction
 */
router.delete('/:id', async (req, res) => {
    try {
        const { id } = req.params;

        // Check ownership
        const [existing] = await pool.query(
            'SELECT * FROM transactions WHERE id = ? AND user_id = ?',
            [id, req.user.id]
        );

        if (existing.length === 0) {
            return res.status(404).json({ error: 'Transaction not found.' });
        }

        await pool.query('DELETE FROM transactions WHERE id = ? AND user_id = ?', [id, req.user.id]);

        res.json({ message: 'Transaction deleted successfully!' });

    } catch (err) {
        console.error('Delete transaction error:', err);
        res.status(500).json({ error: 'Server error.' });
    }
});

module.exports = router;
