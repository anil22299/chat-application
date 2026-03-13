/**
 * Contact controller: request/response handling for chat_contacts and
 * related helper flows (e.g., create contact + conversation in one step).
 */
import * as contactService from "../services/contact.service.js";
import * as authService from "../services/auth.service.js";
import * as conversationService from "../services/conversation.service.js";
import { createError } from "../middleware/errorHandler.js";

/**
 * GET /contacts
 * Query: owner_user_id (required) — current user's ID
 */
export async function listMyContacts(req, res, next) {
  try {
    const ownerUserId = req.query.owner_user_id || req.query.ownerId;
    if (!ownerUserId || !String(ownerUserId).trim()) {
      return next(createError("owner_user_id query parameter is required", 400));
    }

    const contacts = await contactService.listForOwner(ownerUserId);
    res.status(200).json({
      success: true,
      data: contacts,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /contacts
 * Body: { owner_user_id, contact_user_id, nickname? }
 */
export async function createContact(req, res, next) {
  try {
    const { owner_user_id, ownerUserId, contact_user_id, contactUserId, nickname } =
      req.body || {};

    const owner = owner_user_id || ownerUserId;
    const contact = contact_user_id || contactUserId;

    if (!owner || !String(owner).trim()) {
      return next(createError("owner_user_id is required", 400));
    }
    if (!contact || !String(contact).trim()) {
      return next(createError("contact_user_id is required", 400));
    }

    const contactRow = await contactService.createContact({
      ownerUserId: owner,
      contactUserId: contact,
      nickname,
    });

    res.status(201).json({
      success: true,
      data: contactRow,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /contacts/with-conversation
 * Body: { owner_user_id, country_code, phone_number, display_name }
 *
 * Flow:
 * 1) Find or create chat_users row for the contact (by phone).
 * 2) Create/ensure chat_contacts row (nickname = display_name).
 * 3) Create a direct conversation between owner and contact, with metadata
 *    whose name equals display_name and also add to contacts.
 */
export async function createContactWithConversation(req, res, next) {
  try {
    const { owner_user_id, ownerUserId, country_code, phone_number, display_name } =
      req.body || {};

    const owner = owner_user_id || ownerUserId;
    const cc = String(country_code || "").trim();
    const phone = String(phone_number || "").trim();
    const name = String(display_name || "").trim();

    if (!owner || !String(owner).trim()) {
      return next(createError("owner_user_id is required", 400));
    }
    if (!cc || !phone) {
      return next(createError("country_code and phone_number are required", 400));
    }
    if (!name) {
      return next(createError("display_name is required", 400));
    }

    // 1) Find or create the contact user in chat_users.
    let user = await authService.findByPhone(cc, phone);
    if (!user) {
      user = await authService.createUser({
        country_code: cc,
        phone_number: phone,
        display_name: name,
        about: null,
        avatar_url: null,
      });
    }

    const contactUserId = user.user_id;

    // 2) Ensure a contact row exists, with nickname = display_name.
    const contactRow = await contactService.createContact({
      ownerUserId: owner,
      contactUserId,
      nickname: name,
    });

    // 3) Create a direct conversation with metadata name = display_name.
    const conversation = await conversationService.createConversation({
      userId: owner,
      type: "direct",
      otherUserId: contactUserId,
      addToContacts: true,
      name,
    });

    res.status(201).json({
      success: true,
      data: {
        user,
        contact: contactRow,
        conversation,
      },
    });
  } catch (err) {
    next(err);
  }
}


