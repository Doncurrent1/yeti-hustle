module yeti_hustle::badges {
    use std::string::{Self, String};
    use sui::display_registry::{Self, DisplayRegistry};
    use sui::package::{Self, Publisher};
    use sui::table::{Self, Table};
    use sui::event;

    const EAlreadyClaimed: u64 = 0;
    const EUnknownBadge: u64 = 1;

    public struct BADGES has drop {}

    public struct Badge has key, store {
        id: UID,
        badge_id: u8,
        name: String,
        description: String,
        image_url: String,
        season: u64,
    }

    public struct Registry has key {
        id: UID,
        claimed: Table<address, vector<u8>>,
    }

    public struct BadgeClaimed has copy, drop {
        claimer: address,
        badge_id: u8,
    }

    fun init(otw: BADGES, ctx: &mut TxContext) {
        package::claim_and_keep(otw, ctx);
        transfer::share_object(Registry {
            id: object::new(ctx),
            claimed: table::new(ctx),
        });
    }

    fun badge_meta(badge_id: u8): (String, String, String) {
        let image = string::utf8(b"https://doncurrent1.github.io/yeti-hustle/");
        if (badge_id == 1) {
            (string::utf8(b"Yeti Hustle: First Save"),
             string::utf8(b"Made a first deposit at the Bank in Yeti Hustle. Souvenir badge, not proof of skill."),
             image)
        } else if (badge_id == 2) {
            (string::utf8(b"Yeti Hustle: Scam Dodger"),
             string::utf8(b"Spotted the scam and walked away in Yeti Hustle. Souvenir badge, not proof of skill."),
             image)
        } else if (badge_id == 3) {
            (string::utf8(b"Yeti Hustle: Town Regular"),
             string::utf8(b"Hung out with the crew in Yeti Hustle. Souvenir badge, not proof of skill."),
             image)
        } else if (badge_id == 4) {
            (string::utf8(b"Yeti Hustle: Season Survivor"),
             string::utf8(b"Finished a 30 day season in Yeti Hustle. Souvenir badge, not proof of skill."),
             image)
        } else if (badge_id == 5) {
            (string::utf8(b"Yeti Hustle: Gig Worker"),
             string::utf8(b"Finished gigs around town in Yeti Hustle. Souvenir badge, not proof of skill."),
             image)
        } else if (badge_id == 6) {
            (string::utf8(b"Yeti Hustle: Genesis"),
             string::utf8(b"Early supporter souvenir from the CLAY window. Not proof of skill."),
             image)
        } else { abort EUnknownBadge }
    }

    public entry fun claim_badge(
        registry: &mut Registry,
        badge_id: u8,
        ctx: &mut TxContext,
    ) {
        let sender = tx_context::sender(ctx);
        let (name, description, image_url) = badge_meta(badge_id);
        if (!table::contains(&registry.claimed, sender)) {
            table::add(&mut registry.claimed, sender, vector[]);
        };
        let mine = table::borrow_mut(&mut registry.claimed, sender);
        assert!(!vector::contains(mine, &badge_id), EAlreadyClaimed);
        vector::push_back(mine, badge_id);
        transfer::transfer(
            Badge { id: object::new(ctx), badge_id, name, description,
                    image_url, season: 1 },
            sender,
        );
        event::emit(BadgeClaimed { claimer: sender, badge_id });
    }

    entry fun create_display(
        publisher: &Publisher,
        registry: &mut DisplayRegistry,
        ctx: &mut TxContext,
    ) {
        let (mut display, cap) =
            display_registry::new_with_publisher<Badge>(publisher, registry, ctx);
        display.set(&cap, string::utf8(b"name"), string::utf8(b"{name}"));
        display.set(&cap, string::utf8(b"description"), string::utf8(b"{description}"));
        display.set(&cap, string::utf8(b"image_url"), string::utf8(b"{image_url}"));
        display.set(&cap, string::utf8(b"project_url"), string::utf8(b"https://doncurrent1.github.io/yeti-hustle/"));
        display.set(&cap, string::utf8(b"creator"), string::utf8(b"Yeti Hustle"));
        transfer::public_transfer(cap, tx_context::sender(ctx));
        display_registry::share(display);
    }
}
