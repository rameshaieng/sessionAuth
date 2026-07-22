'use strict';

/**
 * Cart business logic. Presents a single, uniform cart view whether the
 * caller is a guest (cart in session) or an authenticated user (cart in DB),
 * and owns the guest-cart merge performed at login.
 *
 * Uniform item shape returned to the frontend:
 *   { product_id, title, image, brand, category, price, stock, quantity, line_total }
 * Uniform cart shape:
 *   { items: [...], subtotal, count }
 */

const CartModel = require('../models/cart.model');
const ProductModel = require('../models/product.model');
const ApiError = require('../utils/ApiError');

/**
 * Build the aggregate cart shape from priced item rows.
 * @param {object[]} items
 * @returns {{items:object[],subtotal:number,count:number}}
 */
function summarize(items) {
  let subtotal = 0;
  let count = 0;
  for (const item of items) {
    subtotal += Number(item.price) * item.quantity;
    count += item.quantity;
  }
  return {
    items,
    subtotal: Number(subtotal.toFixed(2)),
    count,
  };
}

/**
 * Map a product row + quantity into the uniform item shape.
 */
function toViewItem(product, quantity) {
  return {
    product_id: product.id,
    title: product.title,
    image: product.image,
    brand: product.brand,
    category: product.category,
    price: Number(product.price),
    stock: product.stock,
    quantity,
    line_total: Number((Number(product.price) * quantity).toFixed(2)),
  };
}

const CartService = {
  /* ----------------------------- shared ----------------------------- */

  /**
   * Is this request authenticated?
   * @param {import('express').Request} req
   */
  isLoggedIn(req) {
    return Boolean(req.session && req.session.user && req.session.user.id);
  },

  /* --------------------------- read cart ---------------------------- */

  /**
   * Return the current cart view for guest or user.
   * @param {import('express').Request} req
   * @returns {Promise<object>}
   */
  async getCart(req) {
    if (CartService.isLoggedIn(req)) {
      return CartService.getUserCart(req.session.user.id);
    }
    return CartService.getGuestCart(req);
  },

  /**
   * Build a user's cart view from the database.
   * @param {number} userId
   */
  async getUserCart(userId) {
    const cart = await CartModel.findCartByUserId(userId);
    if (!cart) {
      return summarize([]);
    }
    const rows = await CartModel.findItemsWithProducts(cart.id);
    const items = rows.map((r) =>
      toViewItem(
        {
          id: r.product_id,
          title: r.title,
          image: r.image,
          brand: r.brand,
          category: r.category,
          price: r.price,
          stock: r.stock,
        },
        r.quantity
      )
    );
    return summarize(items);
  },

  /**
   * Build a guest's cart view from the session array.
   * @param {import('express').Request} req
   */
  async getGuestCart(req) {
    const sessionCart = (req.session && req.session.cart) || [];
    if (!sessionCart.length) {
      return summarize([]);
    }

    const items = [];
    for (const entry of sessionCart) {
      // eslint-disable-next-line no-await-in-loop
      const product = await ProductModel.findById(entry.product_id);
      if (product) {
        items.push(toViewItem(product, entry.quantity));
      }
    }
    return summarize(items);
  },

  /* --------------------------- add item ----------------------------- */

  /**
   * Add a product (or increment its quantity), capped at stock.
   * @param {import('express').Request} req
   * @param {number} productId
   * @param {number} quantity
   */
  async addToCart(req, productId, quantity) {
    const qty = Number(quantity) || 1;
    const product = await ProductModel.findById(productId);
    if (!product) {
      throw ApiError.notFound('Product not found');
    }
    if (product.stock <= 0) {
      throw ApiError.badRequest('This product is out of stock');
    }

    if (CartService.isLoggedIn(req)) {
      await CartService.addToUserCart(req.session.user.id, product, qty);
      return CartService.getUserCart(req.session.user.id);
    }

    CartService.addToGuestCart(req, product, qty);
    return CartService.getGuestCart(req);
  },

  /**
   * Add/increment within the DB cart (upsert semantics via UNIQUE constraint).
   */
  async addToUserCart(userId, product, qty) {
    await CartModel.withTransaction(async (conn) => {
      const cartId = await CartModel.getOrCreateCartId(userId, conn);
      const existing = await CartModel.findItem(cartId, product.id, conn);

      if (existing) {
        const newQty = Math.min(existing.quantity + qty, product.stock);
        await CartModel.updateItemQuantity(cartId, product.id, newQty, conn);
      } else {
        const newQty = Math.min(qty, product.stock);
        await CartModel.insertItem(cartId, product.id, newQty, conn);
      }
    });
  },

  /**
   * Add/increment within the session cart.
   */
  addToGuestCart(req, product, qty) {
    if (!req.session.cart) {
      req.session.cart = [];
    }
    const existing = req.session.cart.find((i) => i.product_id === product.id);
    if (existing) {
      existing.quantity = Math.min(existing.quantity + qty, product.stock);
    } else {
      req.session.cart.push({ product_id: product.id, quantity: Math.min(qty, product.stock) });
    }
  },

  /* ------------------------ update quantity ------------------------- */

  /**
   * Set an absolute quantity for a product line, capped at stock.
   * @param {import('express').Request} req
   * @param {number} productId
   * @param {number} quantity
   */
  async updateQuantity(req, productId, quantity) {
    const product = await ProductModel.findById(productId);
    if (!product) {
      throw ApiError.notFound('Product not found');
    }
    const qty = Math.min(Number(quantity), product.stock);
    if (qty < 1) {
      throw ApiError.badRequest('Quantity must be at least 1');
    }

    if (CartService.isLoggedIn(req)) {
      const cartId = await CartModel.getOrCreateCartId(req.session.user.id);
      const existing = await CartModel.findItem(cartId, productId);
      if (!existing) {
        throw ApiError.notFound('Item is not in your cart');
      }
      await CartModel.updateItemQuantity(cartId, productId, qty);
      return CartService.getUserCart(req.session.user.id);
    }

    const sessionCart = (req.session && req.session.cart) || [];
    const existing = sessionCart.find((i) => i.product_id === productId);
    if (!existing) {
      throw ApiError.notFound('Item is not in your cart');
    }
    existing.quantity = qty;
    return CartService.getGuestCart(req);
  },

  /* --------------------------- remove ------------------------------- */

  /**
   * Remove a single product line from the cart.
   * @param {import('express').Request} req
   * @param {number} productId
   */
  async removeItem(req, productId) {
    if (CartService.isLoggedIn(req)) {
      const cart = await CartModel.findCartByUserId(req.session.user.id);
      if (cart) {
        await CartModel.deleteItem(cart.id, productId);
      }
      return CartService.getUserCart(req.session.user.id);
    }

    if (req.session && req.session.cart) {
      req.session.cart = req.session.cart.filter((i) => i.product_id !== productId);
    }
    return CartService.getGuestCart(req);
  },

  /**
   * Clear the entire cart.
   * @param {import('express').Request} req
   */
  async clearCart(req) {
    if (CartService.isLoggedIn(req)) {
      const cart = await CartModel.findCartByUserId(req.session.user.id);
      if (cart) {
        await CartModel.clearItems(cart.id);
      }
      return CartService.getUserCart(req.session.user.id);
    }

    if (req.session) {
      req.session.cart = [];
    }
    return CartService.getGuestCart(req);
  },

  /* ----------------------------- merge ------------------------------ */

  /**
   * Merge the guest session cart into the user's DB cart at login.
   * Quantities are summed and capped at stock. Runs in a single transaction.
   * The session cart is cleared by the caller afterwards.
   *
   * @param {import('express').Request} req
   * @param {number} userId
   * @returns {Promise<void>}
   */
  async mergeGuestCartIntoUser(req, userId) {
    const guestCart = (req.session && req.session.cart) || [];
    if (!guestCart.length) {
      return;
    }

    await CartModel.withTransaction(async (conn) => {
      const cartId = await CartModel.getOrCreateCartId(userId, conn);

      for (const entry of guestCart) {
        // eslint-disable-next-line no-await-in-loop
        const product = await ProductModel.findById(entry.product_id);
        if (!product || product.stock <= 0) {
          continue;
        }
        // eslint-disable-next-line no-await-in-loop
        const existing = await CartModel.findItem(cartId, product.id, conn);
        if (existing) {
          const newQty = Math.min(existing.quantity + entry.quantity, product.stock);
          // eslint-disable-next-line no-await-in-loop
          await CartModel.updateItemQuantity(cartId, product.id, newQty, conn);
        } else {
          const newQty = Math.min(entry.quantity, product.stock);
          // eslint-disable-next-line no-await-in-loop
          await CartModel.insertItem(cartId, product.id, newQty, conn);
        }
      }
    });

    // Clear the guest cart now that it lives in the DB.
    req.session.cart = [];
  },
};

module.exports = CartService;
