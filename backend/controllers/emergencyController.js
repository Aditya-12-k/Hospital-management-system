const EmergencyContact = require('../models/EmergencyContact');

exports.getAll = async (req, res) => {
  try {
    const { category } = req.query;
    const query = { isActive: true };
    if (category) query.category = category;
    const contacts = await EmergencyContact.find(query).sort({ priority: -1, category: 1 });
    res.json(contacts);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.create = async (req, res) => {
  try {
    const { name, number, category, description, priority } = req.body;
    if (!name || !number || !category) {
      return res.status(400).json({ message: 'Name, number, category required' });
    }
    const contact = await EmergencyContact.create({ name, number, category, description, priority: priority || 0 });
    res.status(201).json({ message: 'Emergency contact added', contact });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.update = async (req, res) => {
  try {
    const contact = await EmergencyContact.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!contact) return res.status(404).json({ message: 'Not found' });
    res.json({ message: 'Updated', contact });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.remove = async (req, res) => {
  try {
    await EmergencyContact.findByIdAndDelete(req.params.id);
    res.json({ message: 'Deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};