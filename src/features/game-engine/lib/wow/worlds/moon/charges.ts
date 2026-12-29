function charge(tint: string, glint: string, mask: string[]) {
    const colors: Record<string, string> = {
        k: '#10091e',
        d: '#421441',
        b: tint,
        h: glint,
        w: '#fffeef',
        s: '#879ac1',
    };
    return { tint, glint, colors, mask };
}

/** У значков на пульте и снарядов в небе одна и та же маска. */
export const MOON_CHARGES = {
    burst: charge('#ff8c18', '#ffea53', [
        'kk   kkkkk',
        'khkkkbwhhhkk',
        'kbkbshwwwwwbkk',
        ' kwhsbwhhhhbbhk',
        ' kwhsbwhhhhbbhk',
        'kbkdsbbbbbdbkk',
        'kdkkkdbbbdkk',
        'kk   kkkkk',
    ]),
    blast: charge('#fe2858', '#ffab85', [
        '       kkkkkkk',
        ' kk   kbhhwwwbk',
        ' kbbkkhdwhbbbbhk',
        '  kkhbkhbbbkkbbdk',
        'kkkbkwkhbbkwwkbbk',
        'kwhbkwkbbkwhhwkbkk',
        'kkkbkskdbbkwwkbbk',
        '  kksdkdbbbkkbbdk',
        ' kbdkkbdhbbbbddk',
        ' kd   kdbhhbbdk',
        '       kkkkkkk',
    ]),
    cluster: charge('#00ccd2', '#7bfaff', [
        '  kkkkkkkkk',
        ' kbhwwwwwhbkk',
        '  kddddddbbbk',
        '    kkkkkkkkk',
        'kkkkkbbbbbbbbkkkk',
        'khwhkdwwwwwwhhhbbk',
        'kkkkkdbbbbbbbbdkk',
        '    kkkkkkkkk',
        '  khwwwwwhbbk',
        ' kbhhhhbbbbkk',
        '  kkkkkkkkk',
    ]),
    digger: charge('#d97325', '#ffcf69', [
        '    kk',
        'kkkkwhk  kkk',
        'kshshdk kbhk  kk',
        'kskdkkkwbdkk kwhkk',
        'kwhkhhkwbkkkshhbkkk',
        'kskdkkbwkkkshkkdhhhk',
        'kskdbbwkdkkhkddkkk',
        'kkbbhkkdkbhk  kk',
        '  kbbk   kk',
        '   kk',
    ]),
};
