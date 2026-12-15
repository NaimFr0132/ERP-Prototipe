def post_init_hook(env):
    """Isi stok awal untuk produk demo. Tanpa data demo, tidak melakukan apa pun."""
    if not env.ref('toko_baju.produk_kaos', raise_if_not_found=False):
        return
    location = env.ref('stock.warehouse0').lot_stock_id
    variants = env['product.product'].search([('product_tmpl_id.rk_published', '=', True)], order='id')
    # Pola berulang supaya demo memperlihatkan stok banyak, stok rendah, dan habis.
    for i, variant in enumerate(variants):
        qty = [12, 8, 3, 0, 20][i % 5]
        if qty:  # 0 = sengaja dibiarkan habis
            env['stock.quant']._update_available_quantity(variant, location, qty)
