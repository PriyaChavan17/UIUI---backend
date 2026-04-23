require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// MongoDB Connection
mongoose.connect(process.env.MONGO_URI, {
    dbName: 'velora_db'
}).then(() => console.log('Connected to MongoDB'))
  .catch(err => console.error('MongoDB connection error:', err));

// Schemas & Models
const productSchema = new mongoose.Schema({
    id: Number,
    name: String,
    price: Number,
    img: String
}, { strict: false });

const cartSchema = new mongoose.Schema({
    id: Number,
    name: String,
    price: Number,
    img: String,
    qty: Number
}, { strict: false });

const wishlistSchema = new mongoose.Schema({
    id: Number
}, { strict: false });

const orderSchema = new mongoose.Schema({
    items: Array,
    address: String,
    cardNumber: String,
    upiId: String,
    status: String
}, { strict: false });

const Product = mongoose.model('Product', productSchema, 'products');
const Cart = mongoose.model('Cart', cartSchema, 'cart');
const Wishlist = mongoose.model('Wishlist', wishlistSchema, 'wishlist');
const Order = mongoose.model('Order', orderSchema, 'orders');

// Seed Data
const seedProducts = [
    {id: 1, name: "Silk Dress", price: 450, img: "https://images.unsplash.com/photo-1520975916090-3105956dac38?w=600"},
    {id: 2, name: "Luxury Heels", price: 300, img: "https://images.unsplash.com/photo-1543163521-1bf539c55dd2?w=600"},
    {id: 3, name: "Designer Jacket", price: 700, img: "https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=600"},
    {id: 4, name: "Winter Coat", price: 650, img: "https://images.unsplash.com/photo-1489987707025-afc232f7ea0f?w=600"},
    {id: 5, name: "Formal Shirt", price: 200, img: "https://images.unsplash.com/photo-1521335629791-ce4aec67dd47?w=600"},
    {id: 6, name: "Evening Gown", price: 900, img: "https://images.unsplash.com/photo-1539008835657-9e8e9680c956?w=600"}
];

async function initializeDB() {
    const count = await Product.countDocuments();
    if (count === 0) {
        await Product.insertMany(seedProducts);
        console.log('Seed products inserted');
    }
}
initializeDB();

// API Endpoints

app.get('/products', async (req, res) => {
    try {
        const products = await Product.find({}, '-_id');
        res.json(products);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/cart', async (req, res) => {
    try {
        const cart = await Cart.find({}, '-_id');
        res.json(cart);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/cart/add', async (req, res) => {
    try {
        const { id } = req.body;
        const product = await Product.findOne({ id }, '-_id');
        
        if (!product) return res.status(404).json({ error: "Product not found" });

        const cartItem = await Cart.findOne({ id });
        if (cartItem) {
            await Cart.updateOne({ id }, { $inc: { qty: 1 } });
        } else {
            const newItem = { ...product.toObject(), qty: 1 };
            await Cart.create(newItem);
        }
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/cart/replace', async (req, res) => {
    try {
        const { id } = req.body;
        const product = await Product.findOne({ id }, '-_id');
        
        if (!product) return res.status(404).json({ error: "Product not found" });

        await Cart.deleteMany({});
        const newItem = { ...product.toObject(), qty: 1 };
        await Cart.create(newItem);
        
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/cart/clear', async (req, res) => {
    try {
        await Cart.deleteMany({});
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/wishlist', async (req, res) => {
    try {
        const wishlist = await Wishlist.find({});
        res.json(wishlist.map(w => w.id));
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/wishlist', async (req, res) => {
    try {
        const { id } = req.body;
        const item = await Wishlist.findOne({ id });
        
        if (item) {
            await Wishlist.deleteOne({ id });
        } else {
            await Wishlist.create({ id });
        }
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/checkout', async (req, res) => {
    try {
        const { address, cardNumber, upiId } = req.body;
        const cartItems = await Cart.find({}, '-_id');
        
        if (cartItems.length === 0) return res.status(400).json({ error: "Cart is empty" });

        const order = new Order({
            items: cartItems,
            address: address || "",
            cardNumber: cardNumber || "",
            upiId: upiId || "",
            status: "Success"
        });
        
        await order.save();
        await Cart.deleteMany({});
        
        res.json({ success: true, order });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

const initialPort = process.env.PORT ? parseInt(process.env.PORT, 10) : 5000;

function startServer(port) {
    const server = app.listen(port, () => {
        console.log(`Server running on port ${port}`);
    });

    server.on('error', (err) => {
        if (err.code === 'EADDRINUSE') {
            console.log(`Port ${port} is already in use. Trying port ${port + 1}...`);
            startServer(port + 1);
        } else {
            console.error('Server error:', err);
        }
    });
}

startServer(initialPort);
