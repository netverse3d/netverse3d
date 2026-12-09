import unittest

from facade_layout import FACADE_EXAMPLES, check_distinct_examples, facade_layout, mask_sample


class FacadeLayoutTest(unittest.TestCase):
    def test_tháp_cao_và_mặt_cong_giữ_đủ_tầng_và_một_phần_ba_cửa_sáng(self):
        for columns, rows in ((3, 81), (48, 68)):
            layout = facade_layout(48, 378, columns, rows)
            self.assertEqual(len(layout['cells']), columns * rows)
            self.assertLessEqual(abs(sum(cell['lit'] for cell in layout['cells']) / (columns * rows) - 1 / 3), 1 / (columns * rows))
            warm = sum(cell['lit'] and cell['warm'] for cell in layout['cells'])
            self.assertTrue(1 < warm < sum(cell['lit'] for cell in layout['cells']) / 8)
            for cell in layout['cells'][::columns]:
                x0, z0, x1, z1 = cell['rect']
                self.assertEqual(mask_sample(layout, (x0 + x1) / 2, (z0 + z1) / 2)['lit'], cell['lit'])

    def test_tra_ô_giữ_khung_ở_biên_và_lưới_rất_dày(self):
        layout = facade_layout(4, 8, 3, 4)
        self.assertFalse(mask_sample(layout, 0, 0)['glass'])
        self.assertTrue(mask_sample(layout, 0, 1)['lit'])
        dense = facade_layout(0.06, 0.06, 3, 3)
        for x, z in ((0, 0.03), (0.02, 0.04), (-0.03, 0)):
            self.assertFalse(mask_sample(dense, x, z)['glass'])

    def test_ba_kiểu_dùng_cùng_nhịp_và_tỉ_lệ_cửa_sáng(self):
        for style in ('curtain', 'punched', 'fins'):
            layout = facade_layout(4, 8, 3, 4, style=style, seed=17)
            self.assertEqual(len(layout['cells']), 12)
            self.assertEqual(sum(cell['lit'] for cell in layout['cells']), 4)
            self.assertEqual(sum(cell['lit'] and cell['warm'] for cell in layout['cells']), 1)
            self.assertEqual(layout, facade_layout(4, 8, 3, 4, style=style, seed=17))
            self.assertNotEqual(layout['cells'], facade_layout(4, 8, 3, 4, style=style, seed=91)['cells'])

    def test_hai_biên_sáng_và_tắt_không_lẫn_với_khung(self):
        for ratio, count in ((0, 0), (1, 6)):
            layout = facade_layout(4, 4, 3, 2, lit_ratio=ratio)
            self.assertEqual(sum(cell['lit'] for cell in layout['cells']), count)
            for cell in layout['cells']:
                x0, z0, x1, z1 = cell['rect']
                sample = mask_sample(layout, (x0 + x1) / 2, (z0 + z1) / 2)
                self.assertEqual(sample['glass'], True)
                self.assertEqual(sample['lit'], bool(ratio))
            self.assertEqual(mask_sample(layout, 0, 0)['glass'], False)

    def test_cửa_nằm_trong_mặt_tiền_và_bản_xa_lấy_đúng_ảnh_của_bản_gần(self):
        for style in ('curtain', 'punched', 'fins'):
            layout = facade_layout(4, 8, 3, 4, style=style)
            for cell in layout['cells']:
                x0, z0, x1, z1 = cell['rect']
                self.assertTrue(-2 < x0 < x1 < 2)
                self.assertTrue(0 < z0 < z1 < 8)
                self.assertEqual(mask_sample(layout, (x0 + x1) / 2, (z0 + z1) / 2)['key'], cell['key'])

    def test_ba_mẫu_mặt_tiền_ví_dụ_có_bố_cục_ô_sáng_khác_nhau_từng_đôi(self):
        self.assertEqual([example['style'] for example in FACADE_EXAMPLES], ['curtain', 'punched', 'fins'])
        check_distinct_examples(FACADE_EXAMPLES)
        layouts = {tuple(cell['lit'] for cell in facade_layout(4, 8, 3, 4, example['style'], example['seed'])['cells'])
                   for example in FACADE_EXAMPLES}
        self.assertEqual(len(layouts), 3)

    def test_từ_chối_hai_mẫu_ví_dụ_dùng_chung_hạt_giống(self):
        same_seed = [dict(example, seed=37) for example in FACADE_EXAMPLES]
        with self.assertRaises(ValueError):
            check_distinct_examples(same_seed)

    def test_từ_chối_tham_số_không_hợp_lệ(self):
        for options in ({'width': 0}, {'height': float('inf')}, {'columns': 0},
                        {'rows': 1.5}, {'style': 'unknown'}, {'lit_ratio': 1.1}, {'seed': 'bad'}):
            with self.assertRaises(ValueError):
                facade_layout(**{'width': 4, 'height': 4, 'columns': 3, 'rows': 2, **options})


if __name__ == '__main__':
    unittest.main()
