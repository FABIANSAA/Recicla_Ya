const express = require('express');
const {
  createPickup,
  listPickups,
  getPickupById,
  updatePickupStatus,
} = require('./pickups.service');

const router = express.Router();

router.get('/', (req, res, next) => {
  try {
    const { status, zone, userId } = req.query;
    const items = listPickups({ status, zone, userId });
    res.json({ items, total: items.length });
  } catch (err) {
    next(err);
  }
});

router.post('/', (req, res, next) => {
  try {
    const { item, duplicated } = createPickup(req.body);
    res.status(duplicated ? 200 : 201).json({
      ...item,
      duplicated,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', (req, res, next) => {
  try {
    const item = getPickupById(req.params.id);
    res.json(item);
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/status', (req, res, next) => {
  try {
    const { status, note } = req.body || {};
    const updated = updatePickupStatus(req.params.id, status, note);
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
