const atlasConfig = {
  brandSubtitle: '3 分钟看懂明朝服饰',
  modeFilters: [
    {
      key: 'volume_01',
      label: '卷之一 皇帝冠服',
      range: '皇帝冠服'
    },
    {
      key: 'volume_02',
      label: '卷之二 后妃冠服',
      range: '后妃冠服'
    },
    {
      key: 'volume_03',
      label: '卷之三 皇子女冠服',
      range: '皇子女冠服'
    },
    {
      key: 'volume_04',
      label: '卷之四 内使宫人冠服',
      range: '内使宫人冠服'
    },
    {
      key: 'volume_05',
      label: '卷之五 文武官冠服',
      range: '文武官冠服'
    },
    {
      key: 'volume_06',
      label: '卷之六 命妇冠服',
      range: '命妇冠服'
    },
    {
      key: 'volume_07',
      label: '卷之七 军校冠服',
      range: '军校冠服'
    },
    {
      key: 'volume_08',
      label: '卷之八 生员吏员巾服',
      range: '生员吏员巾服'
    },
    {
      key: 'volume_09',
      label: '卷之九 士庶巾服',
      range: '士庶巾服'
    },
    {
      key: 'volume_10',
      label: '卷之十 士庶妻冠服',
      range: '士庶妻冠服'
    },
    {
      key: 'volume_11',
      label: '卷之十一 婚丧冠服',
      range: '婚丧冠服'
    },
    {
      key: 'volume_12',
      label: '卷之十二 仆役巾服',
      range: '仆役巾服'
    },
    {
      key: 'volume_13',
      label: '卷之十三 乐舞巾服',
      range: '乐舞巾服'
    },
    {
      key: 'volume_14',
      label: '卷之十四 僧道杂流巾服',
      range: '僧道杂流巾服'
    }
  ],
  categoryFilters: [
    {
      key: 'all',
      label: '全部'
    },
    {
      key: 'royal',
      label: '皇室服饰',
      parentKey: 'volume_01'
    },
    {
      key: 'official',
      label: '官员服饰',
      parentKey: 'volume_05'
    },
    {
      key: 'mingfu',
      label: '命妇服饰',
      parentKey: 'volume_06'
    },
    {
      key: 'noble_female',
      label: '士族女服',
      parentKey: 'volume_10'
    },
    {
      key: 'scholar_male',
      label: '士人男服',
      parentKey: 'volume_09'
    },
    {
      key: 'daily',
      label: '民间日常',
      parentKey: 'volume_09'
    },
    {
      key: 'wedding',
      label: '婚嫁服饰',
      parentKey: 'volume_11'
    },
    {
      key: 'military',
      label: '军事特殊',
      parentKey: 'volume_07'
    }
  ]
}

module.exports = {
  atlasConfig
}
